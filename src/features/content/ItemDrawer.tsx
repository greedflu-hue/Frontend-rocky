import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Check, FileText, Pencil, Send, SkipForward, Trash2, Undo2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDate, formatDay } from '../../lib/presentation';
import { canEdit, dueText, missingFields, retryText, stageOf, type AiFeedback, type ContentItem, type ContentStatus, type Step } from './content';
import { DraftPanel, Skipped } from './DraftPanel';
import { PerformancePanel } from './PerformancePanel';
import { DayTile, Road } from './Progress';

function Review({ feedback }: { feedback: AiFeedback }) {
  if (feedback.skipped) return <Skipped by={feedback.skipped} />;
  if (feedback.error) return <div className="content-review" data-tone="error"><h4>AI ตรวจไม่สำเร็จ</h4><p>{feedback.error}</p></div>;
  if (feedback.score === undefined) return null;
  return <div className="content-review" data-tone={feedback.pass ? 'pass' : 'miss'}>
    <h4>ผลตรวจจาก AI {feedback.score}/100 · {feedback.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}</h4>
    <p>{feedback.summary}</p>
    {!!feedback.fixes?.length && <><h4>ควรแก้</h4><ul>{feedback.fixes.map((line) => <li key={line}>{line}</li>)}</ul></>}
    {!!feedback.strengths?.length && <><h4>ทำได้ดี</h4><ul>{feedback.strengths.map((line) => <li key={line}>{line}</li>)}</ul></>}
  </div>;
}

/** What to know before doing the step; only said to the person whose turn it is, or who is waiting. */
const hints: Partial<Record<ContentStatus, [me: string, wait: string]>> = {
  draft: ['AI อ่านก่อน ผ่านแล้วส่งต่อให้ผู้ดูแลหลักเอง', ''],
  ai_reviewing: ['', 'เสร็จแล้วจะแจ้งที่กระดิ่ง'],
  need_revision: ['ดูสิ่งที่ต้องแก้ด้านล่าง แล้วส่งใหม่ได้เลย', ''],
  pending_lead: ['อ่าน concept ด้านล่าง ถ้ายังไม่ใช่ ส่งกลับพร้อมเหตุผลได้', 'อนุมัติแล้วจะแจ้งที่กระดิ่ง'],
  concept_approved: ['ใส่แคปชันที่จะโพสต์และไฟล์ดราฟต์ แล้วส่งตรวจ', ''],
  draft_ai_reviewing: ['', 'เสร็จแล้วจะแจ้งที่กระดิ่ง'],
  draft_need_revision: ['ดูสิ่งที่ต้องแก้ เปลี่ยนไฟล์หรือแคปชัน แล้วส่งใหม่', ''],
  draft_pending_lead: ['เปิดดูไฟล์และแคปชัน ถ้ายังไม่ใช่ ส่งกลับพร้อมเหตุผลได้', 'อนุมัติแล้วจะแจ้งที่กระดิ่ง'],
};

type Props = {
  step: Step; mine: boolean; operator: boolean; owner: boolean; direct: boolean; showCreator: boolean; busy: boolean; error: string;
  onChanged: () => Promise<unknown>; onDraftSubmit: () => void;
  onEdit: () => void; onSubmit: () => void; onDelete: () => void; onApprove: () => void; onReject: () => void; onWithdraw: () => void; onSkipAi: () => void;
};

function Job({ item, step, mine, operator, owner, direct, showCreator, busy, error, onChanged, onDraftSubmit, onEdit, onSubmit, onDelete, onApprove, onReject, onWithdraw, onSkipAi, onClose }: Props & { item: ContentItem; onClose: () => void }) {
  const stage = stageOf(item.status), editable = mine && canEdit(item);
  const missing = editable ? missingFields(item) : [];
  const deciding = owner && (item.status === 'pending_lead' || item.status === 'draft_pending_lead');
  const reviewing = item.status === 'ai_reviewing' || item.status === 'draft_ai_reviewing';
  const takeBack = mine && reviewing && !!item.ai_queued, skipAi = operator && reviewing && !!item.ai_retry_at;
  const due = item.draft_due && stage < 3 ? dueText('ส่งดราฟต์', item.draft_due) : stage < 4 ? dueText('โพสต์', item.plan_date) : '';
  const hint = missing.length ? `ยังขาด ${missing.map(({ label }) => label).join(', ')}` : item.ai_retry_at ? retryText(item.ai_retry_at) : hints[item.status]?.[step.turn === 'me' ? 0 : 1];
  const writeFirst = !!missing.length || item.status === 'need_revision'; // sent back: change it before sending it again
  const edit = <button type="button" className={writeFirst ? 'btn btn--primary' : 'btn'} disabled={busy} onClick={onEdit}><Pencil size={16} aria-hidden="true" />{missing.length ? 'กรอกช่องที่ขาด' : writeFirst ? 'แก้ concept' : 'แก้ไข'}</button>;
  const draft = (part: 'draft' | 'proof') => <DraftPanel key={`${item.id}-${part}`} item={item} part={part} direct={direct} mine={mine} busy={busy} onChanged={onChanged} onSubmit={onDraftSubmit} />;
  const said = <>{item.lead_comment && <p className="content-lead"><b>{item.decided_by}</b> {stage === 1 ? 'ส่งกลับ' : 'อนุมัติ'}{item.decided_at && ` (${formatDate(item.decided_at)})`}: {item.lead_comment}</p>}
    <Review feedback={item.ai_feedback} /></>;
  const facts = [['รูปแบบ', [item.format, item.pillar].filter(Boolean).join(' · ')], ['แคปชัน', item.caption], ['แฮชแท็ก', item.hashtags], ['Story Board', item.storyboard], ['Remarks', item.remarks],
    ['Ads', item.ads ? `ยิง Ads${item.ad_budget === null ? '' : ` งบ ${item.ad_budget.toLocaleString('th-TH')} บาท`}` : '']].filter(([, text]) => text);
  const concept = <>{facts.length ? <dl>{facts.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl> : <p className="content-draft__hint">ยังไม่ได้กรอกอะไร</p>}</>;
  const past = (title: string, note: string, body: ReactNode) => <details className="job__past"><summary>{title}<small>{note}</small></summary>{body}</details>;

  return <>
    <header className="job__head">
      <DayTile date={item.plan_date} />
      <div><h2 id="job-title">{item.concept_name || 'ยังไม่ตั้งชื่อ'}</h2>
        <p>{[item.platforms.join(' · '), showCreator ? item.creator : ''].filter(Boolean).join(' · ') || 'ยังไม่เลือกแพลตฟอร์ม'}</p></div>
      <button type="button" aria-label="ปิด" onClick={onClose}><X size={20} aria-hidden="true" /></button>
    </header>
    <Road at={item.performance_feedback.score === undefined ? stage : 5} from={item.brief ? 0 : 1} />
    {error && <p role="alert" className="content-error">{error}</p>}
    <section className="job__next" data-turn={step.turn} aria-labelledby="job-step">
      <div><h3 id="job-step">{step.text}</h3>{due && <span>{due}</span>}</div>
      {hint && <p>{hint}{mine && reviewing && (takeBack ? ' ถ้าอยากแก้ก่อน ดึงกลับมาได้' : ' AI กำลังอ่านอยู่ ยังแก้ไม่ได้')}</p>}
      {stage === 1 && said}
      {stage === 2 && draft('draft')}
      {stage === 3 && draft('proof')}
      {stage === 4 && <PerformancePanel key={item.id} item={item} mine={mine} busy={busy} onChanged={onChanged} />}
      {(editable || deciding || takeBack || skipAi) && <div className="job__actions">
        {editable && <>{writeFirst && edit}
          {!missing.length && <button type="button" className={writeFirst ? 'btn' : 'btn btn--primary'} disabled={busy} onClick={onSubmit}><Send size={16} aria-hidden="true" />{direct ? 'ส่งให้ผู้ดูแลหลัก' : 'ส่งให้ AI ตรวจ'}</button>}
          {!writeFirst && edit}</>}
        {deciding && <><button type="button" className="btn btn--primary" disabled={busy} onClick={onApprove}><Check size={16} aria-hidden="true" />อนุมัติ</button>
          <button type="button" className="btn" disabled={busy} onClick={onReject}>ส่งกลับให้แก้</button></>}
        {skipAi && <button type="button" className="btn" disabled={busy} onClick={onSkipAi}><SkipForward size={16} aria-hidden="true" />{owner ? 'ตรวจเองเลย ไม่รอ AI' : 'ส่งให้อนุมัติเลย ไม่รอ AI'}</button>}
        {takeBack && <button type="button" className="btn" disabled={busy} onClick={onWithdraw}><Undo2 size={16} aria-hidden="true" />ดึงกลับมาแก้</button>}
      </div>}
    </section>
    {stage === 1 ? <section className="job__now" aria-labelledby="job-concept"><h3 id="job-concept">Concept</h3>{concept}</section>
      : past('Concept', item.ai_feedback.score === undefined ? 'อนุมัติแล้ว' : `อนุมัติแล้ว · AI ${item.ai_feedback.score}/100`, <>{said}{concept}</>)}
    {stage > 2 && past('ดราฟต์', item.draft_ai_feedback.score === undefined ? 'อนุมัติแล้ว' : `อนุมัติแล้ว · AI ${item.draft_ai_feedback.score}/100`, draft('draft'))}
    {stage > 3 && past('หลักฐานการโพสต์', item.actual_post_date ? `โพสต์ ${formatDay(item.actual_post_date)}` : '', draft('proof'))}
    {(!!item.brief || (mine && item.status === 'draft')) && <footer className="job__foot">
      {item.brief && <Link className="btn" to={`/briefs?id=${item.brief}`}><FileText size={16} aria-hidden="true" />อ่านบรีฟของงานนี้</Link>}
      {mine && !item.brief && item.status === 'draft' && <button type="button" className="link-button" disabled={busy} onClick={onDelete}><Trash2 size={16} aria-hidden="true" />ลบร่างนี้</button>}
    </footer>}
  </>;
}

/** One job beside the calendar: where it stands, the one thing to do now, and what was done before. It slides in and out, so the page behind stays put. */
export function ItemDrawer({ item, onClose, children, ...props }: Props & { item?: ContentItem; onClose: () => void; children?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const last = useRef<{ item: ContentItem; props: Props }>(undefined); // still drawn while the drawer slides away
  if (item) last.current = { item, props };
  const open = !!item, shown = last.current;
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) { element.showModal(); element.scrollTop = 0; }
    if (!open && element.open) element.close();
  }, [open]);
  return <dialog ref={dialog} className="job" aria-labelledby="job-title" onCancel={(event) => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    {shown && <div className="job__body"><Job key={shown.item.id} {...shown.props} item={shown.item} onClose={onClose} />{children}</div>}
  </dialog>;
}
