import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ComparisonAnalytics } from '../../api';
import { ComparisonScatter } from './ComparisonScatter';
import { readableReport } from './reportText';

export function BrandSummaryReport({ report, analytics }: { report: string; analytics?: ComparisonAnalytics | null }) {
  const content = readableReport(report);
  const split = analytics ? content.search(/^## คลิปเด่นของแต่ละแบรนด์\s*$/m) : -1;
  const sections = split >= 0 ? [content.slice(0, split), content.slice(split)] : [content];

  return <div className="report-body">
    {sections.map((section, index) => <div key={index}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['img']}
        components={{ table: ({ children }) => <div className="table-wrap" role="region" aria-label="ตารางรายงาน เลื่อนแนวนอนเพื่อดูข้อมูลทั้งหมด" tabIndex={0}><table className="table">{children}</table></div> }}>
        {section}
      </ReactMarkdown>
      {index === 0 && split >= 0 && analytics && <ComparisonScatter analytics={analytics} />}
    </div>)}
  </div>;
}
