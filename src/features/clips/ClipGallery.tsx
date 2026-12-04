import { useEffect, useState } from 'react';
import { ArrowUpRight, Clapperboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Observation } from '../../api';
import { StatusBadge } from '../../components/StatusBadge';

function Cover({ item }: { item: Observation }) {
  const url = item.fields.find((field) => /video|วิดีโอ/i.test(field.label))?.image_urls[0];
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  return (
    <span className="clip-card__cover">
      {url && !broken
        ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : <Clapperboard size={30} aria-hidden="true" />}
    </span>
  );
}

export function ClipGallery({ items, backTo }: { items: Observation[]; backTo: string }) {
  return (
    <ul className="clip-grid" aria-label="รายการคลิป">
      {items.map((item, index) => <li key={item.id} className="clip-card" data-tone={index % 3}>
        <div className="clip-card__top">
          <Cover item={item} />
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
