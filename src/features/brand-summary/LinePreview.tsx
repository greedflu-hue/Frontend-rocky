import { Link } from 'react-router-dom';
import { lineDraft } from './reportText';

export function LinePreview({ report, brandNames, reportId, dateRange }: {
  report: string; brandNames: string[]; reportId: string; dateRange?: string;
}) {
  const draft = lineDraft(report, brandNames, dateRange);
  return <div className="home-phone">
    <span className="mono">ตัวอย่างการ์ดบนเว็บ · ยังไม่ได้ส่ง LINE</span>
    <div className="home-bubble">
      <div className="home-bubble__head" aria-hidden="true">
        <span className="c1" /><span className="c2" /><span className="mono">{draft.period}</span>
      </div>
      <div className="home-bubble__body">
        <span className="home-bubble__label">CLIP INSIGHT · FOR YOUR TEAM</span>
        <div className="home-bubble__title">{draft.title}</div>
        <p className="home-bubble__text">{draft.teaser}</p>
        {draft.idea && <p className="home-bubble__idea"><strong>ลองกับทีม:</strong> {draft.idea}</p>}
        <Link className="btn btn--primary" to={`/brand-comparisons?report=${encodeURIComponent(reportId)}`}>{draft.action}</Link>
      </div>
    </div>
  </div>;
}
