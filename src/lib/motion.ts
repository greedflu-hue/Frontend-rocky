export const reducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Moves a highlight under `target`. Size is set once and only `transform` animates, so it stays smooth at any refresh rate. */
export function glide(mark: HTMLElement, target: HTMLElement, instant = false) {
  const left = `${target.offsetLeft}px`, width = `${target.offsetWidth}px`;
  if (mark.style.left === left && mark.style.width === width) return;
  const from = mark.getBoundingClientRect();
  mark.getAnimations().filter((item) => item.id === 'glide').forEach((item) => item.cancel());
  mark.style.left = left;
  mark.style.width = width;
  const to = mark.getBoundingClientRect();
  if (instant || !from.width || !to.width || reducedMotion()) return;
  mark.animate([{ transform: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})` }, { transform: 'none' }],
    { id: 'glide', duration: 350, easing: 'cubic-bezier(.2, 0, 0, 1)' });
}
