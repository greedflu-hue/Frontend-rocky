import { useEffect, useState } from 'react';

function useSlow() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 10_000);
    return () => window.clearTimeout(timer);
  }, []);
  return slow;
}

/** Shown after ten seconds. Reloading is offered only where the loader replaces the content, so it cannot wipe a half-filled form. */
function SlowNotice({ reload }: { reload: boolean }) {
  return <span className="sv-loading__slow">โหลดช้ากว่าปกติ
    {reload && <button type="button" className="btn" onClick={() => window.location.reload()}>โหลดหน้าใหม่</button>}
  </span>;
}

/** ShugarVibe Sight loading state: the SV mark filling and a message. CSS holds it back 0.3s so quick loads never flash it. */
export function Loading({ label = 'กำลังโหลดข้อมูล', size = 'block', mark = true }: { label?: string; size?: 'block' | 'inline'; mark?: boolean }) {
  const slow = useSlow();
  return <div className="sv-loading" data-size={size} role="status" aria-live="polite">
    {mark && <span className="sv-loading__mark" aria-hidden="true"><span>SV</span></span>}
    <span className="sv-loading__text">{label.replace(/[.…]+$/, '')}…</span>
    {slow && <SlowNotice reload={size === 'block'} />}
  </div>;
}

/** Placeholder cards shaped like the clip cards that will replace them; the label is for screen readers. */
export function SkeletonCards({ label = 'กำลังโหลดข้อมูล', count = 6 }: { label?: string; count?: number }) {
  const slow = useSlow();
  return <>
    <div role="status" className="text-center">
      <span className="sr-only">{label}</span>
      {slow && <SlowNotice reload />}
    </div>
    <div className="sv-skeleton-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <div key={index} className="sv-skeleton-card" style={{ animationDelay: `${index * 60}ms` }}>
      <span className="sv-skel sv-skel--thumb" /><span className="sv-skel sv-skel--line" /><span className="sv-skel sv-skel--line sv-skel--short" />
      <span className="sv-skel sv-skel--stats" />
    </div>)}
    </div>
  </>;
}
