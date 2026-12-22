import { Check, FileText, Pencil, Send, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatDay } from '../../lib/presentation';
import { canEdit, missingFields, statusLabels, type AiFeedback, type ContentItem } from './content';
import { DraftPanel } from './DraftPanel';
import { Track } from './Track';
import { PerformancePanel } from './PerformancePanel';

function Review({ feedback, label = '' }: { feedback: AiFeedback; label?: string }) {
  if (feedback.error) return <section className="content-review" data-tone="error"><h3>AI ตรวจ{label}ไม่สำเร็จ</h3><p>{feedback.error}</p></section>;
  if (feedback.score === undefined) return null;
  return <section className="content-review" data-tone={feedback.pass ? 'pass' : 'miss'}>
    <h3>ผลตรวจ{label}จาก AI <b>{feedback.score}/100</b> · {feedback.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}</h3>
    <p>{feedback.summary}</p>
    {!!feedback.strengths?.length && <><h4>ทำได้ดี</h4><ul>{feedback.strengths.map((line) => <li key={line}>{line}</li>)}</ul></>}
    {!!feedback.fixes?.length && <><h4>ควรแก้</h4><ul>{feedback.fixes.map((line) => <li key={line}>{line}</li>)}</ul></>}
  </section>;
}

export function ItemCard({ item, open, mine, owner, direct, showCreator, busy, onChanged, onDraftSubmit, onEdit, onSubmit, onDelete, onApprove, onReject }: {
  item: ContentItem; open?: boolean; mine: boolean; owner: boolean; direct: boolean; showCreator: boolean; busy: boolean;
  onChanged: () => Promise<unknown>; onDraftSubmit: () => void;
  onEdit: () => void; onSubmit: () => void; onDelete: () => void; onApprove: () => void; onReject: () => void;
}) {
  const editable = mine && canEdit(item);
  const missing = editable ? missingFields(item) : [];
  const conceptStage = ['draft', 'ai_reviewing', 'need_revision', 'pending_lead'].includes(item.status);
  return <li className="content-item" data-status={item.status}>
    <details open={open}>
      <summary>
        <span className="content-item__date">{formatDay(item.plan_date)}</span>
        <span className="content-item__name"><b>{item.concept_name || 'ยังไม่ตั้งชื่อ concept'}</b>
          <small>{[item.format, item.pillar, item.platforms.join(' · '), showCreator ? item.creator : ''].filter(Boolean).join(' · ') || 'ยังไม่กรอกรายละเอียด'}</small><Track item={item} /></span>
        <span className="content-status" data-state={item.status}>{statusLabels[item.status]}</span>
      </summary>
      <div className="content-item__body">
        {item.lead_comment && <p className="content-lead"><b>{item.decided_by}</b> {conceptStage ? 'ส่งกลับ' : 'อนุมัติ'}
          {item.decided_at && ` (${formatDate(item.decided_at)})`}: {item.lead_comment}</p>}
        <Review feedback={item.ai_feedback} label={conceptStage ? '' : ' concept '} />
        <dl>
          <dt>แคปชัน</dt><dd>{item.caption || '-'}</dd>
          <dt>แฮชแท็ก</dt><dd>{item.hashtags || '-'}</dd>
          <dt>Story Board</dt><dd>{item.storyboard || '-'}</dd>
          {item.remarks && <><dt>Remarks</dt><dd>{item.remarks}</dd></>}
          <dt>Ads</dt><dd>{item.ads ? `ยิง Ads${item.ad_budget === null ? '' : ` งบ ${item.ad_budget.toLocaleString('th-TH')} บาท`}` : 'ไม่ยิง'}</dd>
        </dl>
        <DraftPanel item={item} direct={direct} mine={mine} busy={busy} onChanged={onChanged} onSubmit={onDraftSubmit} />
        <PerformancePanel item={item} mine={mine} busy={busy} onChanged={onChanged} />
        {missing.length > 0 && <p className="content-missing">ก่อนส่งตรวจ ต้องกรอกอีก {missing.length} ช่อง: <b>{missing.map(({ label }) => label).join(', ')}</b></p>}
        <div className="content-item__actions">
          {editable && !missing.length && <button type="button" className="btn" disabled={busy} onClick={onEdit}><Pencil size={16} aria-hidden="true" />แก้ไข</button>}
          {item.brief && <Link className="btn" to={`/briefs?id=${item.brief}`}><FileText size={16} aria-hidden="true" />เปิดบรีฟ</Link>}
          {mine && !item.brief && item.status === 'draft' && <button type="button" className="btn" disabled={busy} onClick={onDelete}><Trash2 size={16} aria-hidden="true" />ลบร่าง</button>}
          {missing.length > 0 && <button type="button" className="btn btn--primary" disabled={busy} onClick={onEdit}><Pencil size={16} aria-hidden="true" />กรอกช่องที่ขาด</button>}
          {editable && !missing.length && <button type="button" className="btn btn--primary" disabled={busy} onClick={onSubmit}><Send size={16} aria-hidden="true" />{direct ? 'ส่งให้ผู้ดูแลหลัก' : 'ส่งให้ AI ตรวจ'}</button>}
          {owner && (item.status === 'pending_lead' || item.status === 'draft_pending_lead') && <>
            <button type="button" className="btn" disabled={busy} onClick={onReject}><X size={16} aria-hidden="true" />ส่งกลับให้แก้</button>
            <button type="button" className="btn btn--primary" disabled={busy} onClick={onApprove}><Check size={16} aria-hidden="true" />อนุมัติ</button></>}
        </div>
      </div>
    </details>
  </li>;
}
