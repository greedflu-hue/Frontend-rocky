import { Clock } from 'lucide-react';
import { durationText } from '../../lib/clipMetrics';
import '../../styles/clip-info.css';

/** The clip's length and whether it is an ad, shown the same way wherever a clip is described. */
export function ClipMeta({ clip }: { clip: { duration_seconds: number | null; is_ad?: boolean } }) {
  return <span className="clip-meta">
    <span className="clip-meta__length"><Clock size={14} aria-hidden="true" />
      {clip.duration_seconds ? `ยาว ${durationText(clip.duration_seconds)}` : 'ไม่ทราบความยาวคลิป'}</span>
    {clip.is_ad && <span className="clip-meta__ad">โฆษณา</span>}
  </span>;
}
