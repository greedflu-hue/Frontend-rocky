import { useState } from 'react';
import { Clock3, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { panelStyles } from '../../components/uiStyles';
import { formatDate } from '../../lib/presentation';
import { feedbackDue, number, postStatus, postTitle, valueText, type TrackedPost } from './tracking';
import { TikTokThumbnail } from './TikTokThumbnail';

export function TrackedPostCard({ item, onOpen }: { item: TrackedPost; onOpen: (element: HTMLAnchorElement) => void }) {
  const [thumbnailSize, setThumbnailSize] = useState<{ src: string; width: number; height: number } | null>(null);
  const last = item.snapshots.at(-1);
  const before = item.snapshots.at(-2);
  const delta = last?.views != null && before?.views != null ? last.views - before.views : null;
  const creator = item.url.match(/tiktok\.com\/(@[^/]+)/i)?.[1] ?? `TikTok · ${item.video_id}`;
  const size = thumbnailSize?.src === item.thumbnail_url ? thumbnailSize : null;
  const aspectRatio = size ? size.width / size.height : 9 / 16;
  const orientation = aspectRatio > 1.12 ? 'landscape' : aspectRatio < 0.88 ? 'portrait' : 'square';
  const isPortrait = orientation === 'portrait';
  const isSquare = orientation === 'square';
  const compact = orientation !== 'landscape';
  const badgeStyle = { fontSize: compact ? 'clamp(9px, 3.2cqi, 10px)' : 'clamp(10px, 3.7cqi, 11px)' };
  const creatorStyle = { fontSize: compact ? 'clamp(10px, 3.8cqi, 12px)' : 'clamp(11px, 4cqi, 12px)' };
  const titleStyle = {
    fontSize: isSquare ? 'clamp(12px, 4.4cqi, 14px)' : isPortrait ? 'clamp(12px, 5cqi, 15px)' : 'clamp(13px, 5.2cqi, 16px)',
    lineHeight: 1.25,
  };
  const valueStyle = { fontSize: compact ? 'clamp(14px, 5.4cqi, 16px)' : 'clamp(16px, 6cqi, 18px)' };
  const metadataStyle = { fontSize: compact ? 'clamp(10px, 3.5cqi, 11px)' : 'clamp(10px, 3.8cqi, 12px)' };
  const actionStyle = { fontSize: compact ? 'clamp(10px, 3.5cqi, 11px)' : 'clamp(11px, 4cqi, 12px)' };
  return <li className={`${panelStyles} track-card group relative mb-4 break-inside-avoid overflow-hidden shadow-sm`}>
    <div className={`flex ${isPortrait ? '' : 'flex-col'}`}>
      <div className={`track-card__media relative shrink-0 overflow-hidden bg-sky-panel ${isPortrait ? 'w-[40%] max-w-[190px]' : 'w-full'}`}
        style={{ aspectRatio: size ? `${size.width} / ${size.height}` : '9 / 16' }}>
        <TikTokThumbnail src={item.thumbnail_url} alt={`ภาพตัวอย่างจาก TikTok: ${postTitle(item)}`}
          className="absolute inset-0 h-full w-full object-contain"
          fallbackClassName="absolute inset-0 grid place-items-center"
          onLoad={(width, height) => {
            if (width > 0 && height > 0) setThumbnailSize({ src: item.thumbnail_url, width, height });
          }} />
      </div>
      <div className={`track-card__body flex min-w-0 flex-1 flex-col ${isPortrait ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4'}`}
        style={{ containerType: 'inline-size' }}>
        <Link to={`?preview=${item.id}`} onClick={(event) => onOpen(event.currentTarget)}
          className="track-card__link group min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link">
          <div className="flex flex-wrap items-center gap-1.5">
            <span style={badgeStyle} className="max-w-full rounded-full bg-canvas px-2.5 py-1 font-bold leading-4 text-muted">{postStatus(item)}</span>
            {feedbackDue(item) && <span style={badgeStyle} className="rounded-full bg-sky-panel px-2.5 py-1 font-bold leading-4 text-link">รอ feedback</span>}
            {item.source_report && <span style={badgeStyle} className="rounded-full bg-sky-panel px-2.5 py-1 font-bold leading-4 text-link">มีรายงานอ้างอิง</span>}
            {item.competitor_baseline && <span style={badgeStyle} className="max-w-full truncate rounded-full bg-sky-panel px-2.5 py-1 font-bold leading-4 text-link">baseline · {item.competitor_baseline.brand}</span>}
            {item.kol_name && <span style={badgeStyle} className="max-w-full truncate rounded-full bg-sky-metrics px-2.5 py-1 font-bold leading-4 text-link">KOL/ช่อง · {item.kol_name}</span>}
          </div>
          <p style={creatorStyle} className={`${compact ? 'mt-1' : 'mt-2'} truncate font-bold text-muted`}>{creator}</p>
          <h3 style={titleStyle} className={`mt-1 ${isSquare ? 'line-clamp-2' : 'line-clamp-3'} font-bold group-hover:text-link`}>{postTitle(item)}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <p style={valueStyle} className="font-extrabold tabular-nums">{valueText(last?.views)}</p>
            <span style={metadataStyle} className="text-muted">ยอดวิวล่าสุด</span>
            {delta != null && <span style={metadataStyle} className={`rounded-full px-2 py-1 font-bold ${delta > 0 ? 'bg-[#e6f4ee] text-[#23664d]' : delta < 0 ? 'bg-[#fff0ef] text-danger' : 'bg-canvas text-muted'}`}>
              {delta > 0 ? '+' : ''}{number.format(delta)}
            </span>}
          </div>
          <p style={metadataStyle} className="mt-2 flex items-center gap-1 leading-5 text-muted">
            <Clock3 aria-hidden="true" className="h-[1em] w-[1em] shrink-0" />
            {last ? `เก็บล่าสุด ${formatDate(last.checked_at)}` : 'ยังไม่มีผลที่เก็บได้'}
          </p>
        </Link>
        <a href={item.url} target="_blank" rel="noreferrer"
          aria-label={`เปิด ${postTitle(item)} บน TikTok`}
          style={actionStyle}
          className="track-card__external mt-2 inline-flex w-fit items-center gap-1.5 px-2.5 py-1.5 font-bold">
          เปิดบน TikTok <ExternalLink aria-hidden="true" className="h-[1em] w-[1em]" />
        </a>
      </div>
    </div>
  </li>;
}
