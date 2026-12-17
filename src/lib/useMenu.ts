import { useEffect, type RefObject } from 'react';

/** Shared behaviour of an open dropdown: first item focused, arrow keys, and closing on Escape, outside press or Tab away. */
export function useMenu(open: boolean, close: () => void, button: RefObject<HTMLElement | null>, menu: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const items = () => [...menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []];
    const inside = (target: EventTarget | null) => target instanceof Node
      && (menu.current?.contains(target) || button.current?.contains(target));
    const outside = (event: Event) => { if (!inside(event.target)) close(); };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { close(); button.current?.focus(); return; }
      const all = items(), at = all.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? (at < 0 ? -1 : at - 1)
        : event.key === 'Home' ? 0 : event.key === 'End' ? -1 : undefined;
      if (next === undefined) return;
      event.preventDefault();
      all.at(next % all.length)?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    items()[0]?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
    };
    // `close` only sets state, so a new copy of it does not need to reopen the menu.
  }, [open]);
}
