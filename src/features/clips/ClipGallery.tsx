import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Observation } from '../../api';
import { StatusBadge } from '../../components/StatusBadge';
import { ClipCover } from './ClipCover';

export function ClipGallery({ items, backTo }: { items: Observation[]; backTo: string }) {
  return (
    <ul className="clip-grid" aria-label="รายการคลิป">
      {items.map((item, index) => <li key={item.id} className="clip-card" data-tone={index % 3}>
        <div className="clip-card__top">
          <ClipCover item={item} />
          <div className="clip-card__identity">
            <span className="clip-card__brand">{item.brand}</span>
            <Link className="clip-card__title" to={'/clips/' + item.clip_id} state={{ backTo }}>
              {item.title || 'คลิปไม่มีชื่อ'} <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <span className="clip-card__creator">{item.creator || '—'}</span>
          </div>
        </div>
        <dl className="clip-card__metrics">
          <div><dt>ยอดวิว</dt><dd>{item.views || '—'}</dd></div>
          <div><dt>ยอดขาย</dt><dd>{item.sales || '—'}</dd></div>
        </dl>
        <div className="clip-card__status">
          <span>วิดีโอ <StatusBadge state={item.video_state} /></span>
          <span>รายงาน <StatusBadge state={item.report_state} /></span>
        </div>
      </li>)}
    </ul>
  );
}
