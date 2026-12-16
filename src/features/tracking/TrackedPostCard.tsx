import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { watchedText } from '../../lib/clipMetrics';
import { formatDate } from '../../lib/presentation';
import { changeText, checkpointProgress, feedbackDue, postStatus, postTitle, valueText, type TrackedPost } from './tracking';
import { ClipMeta } from '../clips/ClipMeta';
import { TikTokThumbnail } from './TikTokThumbnail';

/** One clip on the wall, framed 9:16 like a TikTok profile, with its way to the 48-hour measurement underneath. */
export function TrackedPostCard({ item, onOpen }: { item: TrackedPost; onOpen: (element: HTMLAnchorElement) => void }) {
  const last = item.snapshots.at(-1);
  const before = item.snapshots.at(-2);
  const delta = last?.views != null && before?.views != null ? last.views - before.views : null;
  const creator = item.kol_name || (item.url.match(/tiktok\.com\/(@[^/]+)/i)?.[1] ?? `TikTok ${item.video_id}`);
  const progress = checkpointProgress(item);
  const origin = item.source_report ? `ลองตามรายงาน ${item.source_report.brand_name}`
    : item.competitor_baseline ? `คลิปคู่แข่ง ${item.competitor_baseline.brand}` : '';
  return <li className="tk-clip">
    <Link to={`?preview=${item.id}`} onClick={(event) => onOpen(event.currentTarget)} className="tk-clip__card">
      <span className="tk-clip__frame">
        <TikTokThumbnail src={item.thumbnail_url} alt="" className="tk-clip__image" />
        {postStatus(item) !== 'ติดตามอยู่' && <span className="tk-clip__status">{postStatus(item)}</span>}
        <span className="tk-clip__views">
          <strong>{valueText(last?.views)}</strong> วิว
          {delta != null && delta !== 0 && <span>{changeText(delta)} จากรอบก่อน</span>}
        </span>
      </span>
      <span className="tk-clip__track" data-due={feedbackDue(item)}>
        <span className="tk-clip__line" aria-hidden="true"><i style={{ transform: `scaleX(${progress.share})` }} /></span>
        {progress.text}
      </span>
      <h3>{postTitle(item)}</h3>
      <ClipMeta clip={item} />
      {item.average_watch_seconds && <span className="tk-clip__meta">ดูเฉลี่ย {watchedText(item.average_watch_seconds, item.duration_seconds)}</span>}
      <span className="tk-clip__meta">{creator}</span>
      {origin && <span className="tk-clip__meta">{origin}</span>}
      <span className="tk-clip__meta">{last ? `เก็บล่าสุด ${formatDate(last.checked_at)}` : 'ยังไม่มีผลที่เก็บได้'}</span>
    </Link>
    <a href={item.url} target="_blank" rel="noreferrer" aria-label={`เปิด ${postTitle(item)} บน TikTok`} className="tk-clip__external">
      เปิดบน TikTok <ExternalLink aria-hidden="true" size={14} /></a>
  </li>;
}
