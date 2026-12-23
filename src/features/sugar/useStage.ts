import { useEffect, useRef, useState } from 'react';
import type { Modes, Stage } from './scene.js';

// One renderer for the whole site: browsers limit how many WebGL contexts a page may hold.
let stage: Promise<Stage> | undefined;
export const openStage = () => stage ??= import('./scene.js').then(async (module) => {
  // Product labels are painted once onto the models, so their font has to be there first.
  await Promise.allSettled([document.fonts.load('600 80px Montserrat', 'A'), document.fonts.load('700 80px Montserrat', 'A'), document.fonts.load('600 80px "SV Thai"', 'ก')]);
  return new module.Stage();
});

/** Shows a 3D scene in `host` until the component leaves; a new `key` builds the scene again. */
export function useStage<K extends keyof Modes>(mode: K, options: () => Modes[K]['options'], key = '') {
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<Modes[K]['controls'] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let left = false, opened: Stage | undefined;
    openStage().then((next) => {
      if (left) return;
      opened = next;
      controls.current = next.mount(element, mode, latest.current());
      setState('ready');
    }).catch(() => { if (!left) setState('failed'); });
    return () => { left = true; controls.current = null; if (opened?.host === element) opened.unmount(); };
  }, [mode, key]);
  return { host, controls, state };
}
