import { Link } from 'react-router-dom';
import { lineDraft, type LineDraft } from './reportText';

export function LinePreview({ report, brandNames, reportId, dateRange }: {
  report: string; brandNames: string[]; reportId: string; dateRange?: string;
}) {
  const draft = lineDraft(report, brandNames, dateRange);
  return <LineCard draft={draft} reportUrl={`/brand-comparisons?report=${encodeURIComponent(reportId)}`} />;
}

export function LineCard({ draft, reportUrl, shareUrl }: {
  draft: LineDraft; reportUrl: string; shareUrl?: string;
}) {
  return <div className="home-phone">
    <span className="mono">ตัวอย่างข้อมูลการ์ด · LINE อาจจัดหน้าแตกต่างจากเว็บ</span>
    <div className="home-bubble">
      <div className="home-bubble__head" aria-hidden="true">
        <span className="c1" /><span className="c2" /><span className="mono">{draft.period}</span>
      </div>
      <div className="home-bubble__body">
        <span className="home-bubble__label">CLIP INSIGHT · FOR YOUR TEAM</span>
        <div className="home-bubble__title">{draft.title}</div>
        <p className="home-bubble__text">{draft.teaser}</p>
        {draft.reason && <p className="home-bubble__idea"><strong>ทำไมอาจเด่น:</strong> {draft.reason}</p>}
        {draft.idea && <p className="home-bubble__idea"><strong>ลองกับทีม:</strong> {draft.idea}</p>}
        <p className="cmp-note">ข้อสังเกตจาก AI ไม่ใช่ข้อพิสูจน์เหตุและผล</p>
        <Link className="btn btn--primary" to={reportUrl}>{draft.action}</Link>
        {shareUrl && <a className="btn" href={shareUrl}>ส่งต่อให้เพื่อน/กลุ่ม</a>}
      </div>
    </div>
  </div>;
}
