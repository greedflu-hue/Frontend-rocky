import { Check, ChevronDown } from 'lucide-react';
import {
  Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type ReactElement, type ReactNode,
} from 'react';

type Option = { value: string; label: ReactNode; text: string; disabled: boolean; group?: string };
type ChangeEvent = { target: { value: string }; currentTarget: { value: string } };

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Reads <option> and <optgroup> children, including ones inside fragments and mapped arrays. */
function readOptions(children: ReactNode, group?: string, out: Option[] = []): Option[] {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<{ children?: ReactNode; value?: string | number; disabled?: boolean; label?: string }>;
    if (element.type === Fragment) readOptions(element.props.children, group, out);
    else if (element.type === 'optgroup') readOptions(element.props.children, element.props.label, out);
    else if (element.type === 'option') {
      const text = textOf(element.props.children);
      out.push({ value: element.props.value != null ? String(element.props.value) : text, label: element.props.children,
        text, disabled: !!element.props.disabled, group });
    }
  });
  return out;
}

/**
 * Drop-in replacement for a native <select>: same value / onChange(event.target.value) / <option> children,
 * drawn as a ShugarVibe menu with keyboard support (arrows, Home/End, Enter, Escape, type to jump).
 */
export function Select({ id, value, onChange, disabled, className = '', children, 'aria-label': ariaLabel }: {
  id?: string; value: string; onChange: (event: ChangeEvent) => void; disabled?: boolean; className?: string;
  children: ReactNode; 'aria-label'?: string;
}) {
  const options = useMemo(() => readOptions(children), [children]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [above, setAbove] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();
  const current = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !root.current) return;
    const box = root.current.getBoundingClientRect();
    setAbove(window.innerHeight - box.bottom < 300 && box.top > window.innerHeight - box.bottom);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function show() {
    if (disabled) return;
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  }
  function choose(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    setOpen(false);
    if (option.value !== value) onChange({ target: { value: option.value }, currentTarget: { value: option.value } });
  }
  function step(from: number, direction: 1 | -1) {
    for (let index = from + direction; index >= 0 && index < options.length; index += direction) {
      if (!options[index].disabled) return index;
    }
    return from;
  }
  function onKeyDown(event: KeyboardEvent) {
    if (disabled) return;
    const key = event.key;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      setActive((index) => step(index, key === 'ArrowDown' ? 1 : -1));
    } else if (key === 'Home' || key === 'End') {
      if (!open) return;
      event.preventDefault();
      setActive(key === 'Home' ? step(-1, 1) : step(options.length, -1));
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(active); else show();
    } else if (key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    } else if (key === 'Tab') {
      setOpen(false);
    } else if (key.length === 1 && !event.metaKey && !event.ctrlKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at > 700 ? '' : typed.current.text) + key.toLocaleLowerCase(), at: now };
      const match = options.findIndex((option) => !option.disabled && option.text.toLocaleLowerCase().startsWith(typed.current.text));
      if (match >= 0) { if (open) setActive(match); else choose(match); }
    }
  }

  return <div ref={root} className={`sv-select ${className}`} data-open={open} data-disabled={!!disabled}>
    <button type="button" id={id} className="sv-select__trigger" disabled={disabled} aria-label={ariaLabel}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
      onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}>
      <span className="sv-select__value">{current ? current.label : <span className="sv-select__placeholder">เลือก</span>}</span>
      <ChevronDown size={16} aria-hidden="true" className="sv-select__chevron" />
    </button>
    {open && <ul ref={list} id={listId} role="listbox" className="sv-select__menu" data-above={above} aria-labelledby={id}>
      {options.map((option, index) => <li key={`${option.group ?? ''}-${option.value}-${index}`} id={`${listId}-${index}`} role="option"
        aria-selected={option.value === value} aria-disabled={option.disabled || undefined}
        data-active={index === active} data-group-start={option.group && option.group !== options[index - 1]?.group ? option.group : undefined}
        style={{ animationDelay: `${Math.min(index, 8) * 18}ms` }}
        onPointerEnter={() => !option.disabled && setActive(index)} onPointerDown={(event) => event.preventDefault()}
        // preventDefault: a <label> around the menu would pass the click to the trigger and reopen it.
        onClick={(event) => { event.preventDefault(); choose(index); }}>
        <span className="sv-select__label">{option.label}</span>
        {option.value === value && <Check size={15} aria-hidden="true" />}
      </li>)}
    </ul>}
  </div>;
}
