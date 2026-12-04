import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { BrandSummaryRun } from '../../api';
import { formatDate, statusLabel } from '../../lib/presentation';

export function RunPicker({ runs, value, disabled, onChange }: {
  runs: BrandSummaryRun[]; value: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: '', time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(0, runs.findIndex((run) => run.id === value) + 1);
  const options = [null, ...runs];

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function choose(index: number) {
    onChange(options[index]?.id ?? '');
    setOpen(false);
    button.current?.focus();
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const key = event.key;
    if (key === 'Escape' && open) {
      event.preventDefault(); setOpen(false);
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setActive(selected); setOpen(true); }
      else setActive((current) => Math.max(0, Math.min(options.length - 1, current + (key === 'ArrowDown' ? 1 : -1))));
    } else if (open && (key === 'Home' || key === 'End')) {
      event.preventDefault(); setActive(key === 'Home' ? 0 : options.length - 1);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else { setActive(selected); setOpen(true); }
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      const text = (now - typeahead.current.time < 700 ? typeahead.current.text : '') + key.toLocaleLowerCase();
      typeahead.current = { text, time: now };
      const match = options.findIndex((run) => (run ? `${formatDate(run.created_at)} ${statusLabel(run.status)} ${run.id}` : 'เลือกรอบการทำงาน').toLocaleLowerCase().startsWith(text));
      if (match >= 0) { setActive(match); setOpen(true); }
    }
  }

  return <div className="run-picker" ref={root} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={button} id="summary-run" type="button" className="run-picker__trigger"
      role="combobox" aria-labelledby="summary-run-heading" aria-expanded={open}
      aria-controls={open ? 'summary-run-options' : undefined}
      aria-activedescendant={open ? `summary-run-option-${active}` : undefined}
      aria-haspopup="listbox" disabled={disabled}
      onKeyDown={keyDown} onClick={() => { if (!open) setActive(selected); setOpen(!open); }}>
      <span>{options[selected] ? formatDate(options[selected]!.created_at) : 'เลือกรอบการทำงาน'}</span>
      {options[selected] && <span className="run-picker__selected">{statusLabel(options[selected]!.status)} · {options[selected]!.brand_count} แบรนด์</span>}
      <ChevronDown size={20} aria-hidden="true" />
    </button>
    {open && <div ref={list} id="summary-run-options" className="run-picker__options" role="listbox" aria-label="รอบการทำงาน">
      {options.map((run, index) => <div key={run?.id ?? 'none'} id={`summary-run-option-${index}`}
        role="option" aria-selected={index === selected} data-index={index} data-active={index === active}
        className="run-picker__option" onMouseMove={() => setActive(index)}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}>
        <span className="run-picker__number">{index ? String(index).padStart(2, '0') : '—'}</span>
        <span className="run-picker__details">
          <strong>{run ? formatDate(run.created_at) : 'เลือกรอบการทำงาน'}</strong>
          {run && <><span>{statusLabel(run.status)} · {run.brand_count} แบรนด์</span><small>{run.id}</small></>}
        </span>
        {index === selected && <Check size={18} aria-hidden="true" />}
      </div>)}
    </div>}
  </div>;
}
