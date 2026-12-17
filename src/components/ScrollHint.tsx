import { useEffect, useRef, type ReactNode } from 'react';

/** Shades the edge of a sideways scroller while more content is hidden past it. */
export function ScrollHint({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outer = box.current!;
    const scroller = outer.firstElementChild as HTMLElement;
    const update = () => {
      outer.dataset.left = String(scroller.scrollLeft > 1);
      outer.dataset.right = String(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
    };
    const size = new ResizeObserver(update);
    [scroller, ...scroller.children].forEach((element) => size.observe(element));
    scroller.addEventListener('scroll', update, { passive: true });
    update();
    return () => { size.disconnect(); scroller.removeEventListener('scroll', update); };
  }, []);
  return <div ref={box} className="scroll-hint">{children}</div>;
}
