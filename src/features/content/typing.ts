import { useState } from 'react';

/** The fields that differ from what is saved. */
export const changed = <T extends object>(saved: T, typed: Partial<T>) => Object.fromEntries(Object.entries(typed)
  .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key as keyof T]))) as Partial<T>;

function stored<T>(key: string): Partial<T> {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch { return {}; }
}
function store(key: string, typed: object) {
  try {
    if (Object.keys(typed).length) localStorage.setItem(key, JSON.stringify(typed)); else localStorage.removeItem(key);
  } catch { /* storage is full or blocked: the typing still works, it is just not kept */ }
}

/** Typing that is kept on this device until it is saved, so a closed tab or a refresh loses nothing.
 * Only the changed fields are kept: the others follow what is saved, also when someone else changes it. */
export function useTyping<T extends object>(name: string, saved: T) {
  const key = `sv-typing:${name}`;
  const [typed, setTyped] = useState(() => stored<T>(key));
  const [restored, setRestored] = useState(() => Object.keys(changed(saved, stored<T>(key))).length > 0);
  const open = changed(saved, typed);
  return {
    value: { ...saved, ...open },
    unsaved: Object.keys(open).length > 0,
    restored,
    set(change: Partial<T>) {
      const next = changed(saved, { ...typed, ...change });
      setTyped(next);
      store(key, next);
    },
    forget() {
      setTyped({});
      setRestored(false);
      store(key, {});
    },
  };
}
