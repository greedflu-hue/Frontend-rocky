/** ShugarVibe Sight loading state: a pulsing SV mark, the message with moving dots, and a sliding bar. */
export function Loading({ label = 'กำลังโหลดข้อมูล', size = 'block', mark = true }: { label?: string; size?: 'block' | 'inline'; mark?: boolean }) {
  return <div className="sv-loading" data-size={size} role="status" aria-live="polite">
    {mark && <span className="sv-loading__mark" aria-hidden="true"><span>SV</span></span>}
    <span className="sv-loading__text">{label.replace(/[.…]+$/, '')}<span className="sv-loading__dots" aria-hidden="true"><i /><i /><i /></span></span>
    {size === 'block' && <span className="sv-loading__bar" aria-hidden="true" />}
  </div>;
}

/** Placeholder cards with a shimmer, shaped like the clip cards that will replace them. */
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return <div className="sv-skeleton-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, index) => <div key={index} className="sv-skeleton-card" style={{ animationDelay: `${index * 60}ms` }}>
      <span className="sv-skel sv-skel--thumb" /><span className="sv-skel sv-skel--line" /><span className="sv-skel sv-skel--line sv-skel--short" />
      <span className="sv-skel sv-skel--stats" />
    </div>)}
  </div>;
}
