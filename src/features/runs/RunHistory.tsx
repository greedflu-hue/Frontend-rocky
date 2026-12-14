import { ArrowUpRight, Square, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Run } from '../../api';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../lib/presentation';
import { Button } from '../../components/Button';
import { emptyStyles, panelStyles, textLinkStyles } from '../../components/uiStyles';

interface RunHistoryProps {
  runs?: Run[];
  operator: boolean;
  busy: boolean;
  hasActive: boolean;
  onStop: (run: Run) => void;
  onRetry: (run: Run) => void;
  onResume: (run: Run) => void;
  onDelete: (run: Run) => void;
}

export function RunHistory({ runs, operator, busy, hasActive, onStop, onRetry, onResume, onDelete }: RunHistoryProps) {
  return <section className={panelStyles + ' run-history'} aria-labelledby="history-title">
    <header className="library-section-head"><div><span className="eyebrow">03 · RUN ARCHIVE</span><h2 id="history-title">ประวัติรอบงาน</h2>
      <p>ย้อนดูผลและจัดการรอบที่บันทึกไว้</p></div><span className="tag">{runs ? `${runs.length} รอบล่าสุด` : 'กำลังโหลด'}</span></header>
    {runs?.length ? <div className="table-wrap"><table className="table run-history__table">
      <thead><tr>{['เริ่มเมื่อ', 'สถานะ', 'คลิป', 'วิดีโอ', 'รายงาน', 'การทำงาน'].map((heading) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{runs.map((run) => <tr key={run.id}>
        <td>{formatDate(run.created_at)}</td><td><StatusBadge state={run.active ? run.phase : run.status} /></td>
        <td>{run.clips}</td><td>{run.videos}</td><td>{run.reports}</td>
        <td><div className="flex flex-wrap items-center gap-2.5">
          <Link className={textLinkStyles} to={'/clips?run=' + run.id}>ดูคลิป <ArrowUpRight size={14} /></Link>
          {operator && run.active && <Button disabled={busy || run.stop_requested} onClick={() => onStop(run)}><Square size={12} />หยุดงาน</Button>}
          {operator && !run.active && run.missing_brands > 0 && <Button disabled={busy || hasActive} onClick={() => onResume(run)}>ดึงแบรนด์ที่ขาด ({run.missing_brands})</Button>}
          {operator && !run.active && run.status !== 'complete' && <Button disabled={busy || hasActive} onClick={() => onRetry(run)}>ลองส่งรายการค้าง</Button>}
          {operator && !run.active && <Button className="text-error-ink" disabled={busy} onClick={() => onDelete(run)}><Trash2 size={14} aria-hidden="true" />ลบรอบ</Button>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : <p className={emptyStyles}>{runs ? 'ยังไม่มีประวัติรอบงาน' : 'กำลังโหลดประวัติ'}</p>}
  </section>;
}
