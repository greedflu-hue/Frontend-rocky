import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { api, post, type User } from '../api';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { Loading } from '../components/Loading';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/useConfirm';
import { CalendarMenu, type Tool } from '../features/content/CalendarMenu';
import { canEdit, currentMonth, itemStep, monthLabel, nearestMonth, shiftMonth, straightToLead, today, type ContentItem, type Overview } from '../features/content/content';
import { ImportDialog } from '../features/content/ImportDialog';
import { ItemDrawer } from '../features/content/ItemDrawer';
import { ItemFormDialog, type ItemInput } from '../features/content/ItemFormDialog';
import { NoticeDialog } from '../features/content/NoticeDialog';
import { PersonaDialog } from '../features/content/PersonaDialog';
import { Reminder } from '../features/content/Reminder';
import { ScheduleSettings } from '../features/content/ScheduleSettings';
import { TodoPanel } from '../features/content/TodoPanel';
import { Board, Calendar } from '../features/content/Views';
import { Segmented } from '../features/home/HomeParts';
import { errorMessage, formatDay } from '../lib/presentation';
import '../styles/retro-library.css';
import '../styles/content.css';
import '../styles/sight-look.css';
import '../styles/flow.css';

export function ContentPage({ user }: { user: User }) {
  const [params] = useSearchParams();
  const { key: visit } = useLocation(); // new on every click, so the same link works twice
  const linkedMonth = params.get('month'), linkedItem = Number(params.get('item'));
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState<number>();
  const [items, setItems] = useState<ContentItem[]>();
  const [months, setMonths] = useState<string[]>([]);
  const [overview, setOverview] = useState<Overview>();
  const [view, setView] = useState<'month' | 'steps'>('month');
  const [failure, setFailure] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<{ item?: ContentItem; date?: string } | null>(null);
  const [rejecting, setRejecting] = useState<ContentItem | null>(null);
  const [tool, setTool] = useState<Tool>();
  const [ask, askDialog] = useConfirm();
  const allowed = user.operator || user.creator;

  const load = useCallback(async (signal?: AbortSignal) => {
    const [list, summary] = await Promise.all([
      api<{ items: ContentItem[]; months?: string[] }>(`content/items/?month=${month}`, { signal }),
      api<Overview>('content/overview/', { signal }),
    ]);
    if (signal?.aborted) return;
    setItems(list.items);
    setMonths(list.months ?? []);
    setOverview(summary);
    setFailure('');
  }, [month]);

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    setItems(undefined);
    load(controller.signal).catch((reason) => { if (!controller.signal.aborted) setFailure(errorMessage(reason)); });
    return () => controller.abort();
  }, [allowed, load]);

  // The AI, the lead and other managers all change items; look again while the page is on screen.
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => { if (!document.hidden) load(controller.signal).catch(() => undefined); }, 10000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [allowed, load]);

  // A reminder links to one item: show its month and open its details.
  useEffect(() => {
    if (linkedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(linkedMonth)) setMonth(linkedMonth);
    if (linkedItem) setSelected(linkedItem);
  }, [visit]);

  const picked = items?.find((item) => item.id === selected);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError('');
    try { await action(); await load(); setNotice(done); return true; }
    catch (reason) { setError(errorMessage(reason)); return false; }
    finally { setBusy(false); }
  }

  async function save(input: ItemInput) {
    const item = form?.item;
    if (await run(async () => { const saved = await post<ContentItem>(item ? `content/items/${item.id}/` : 'content/items/', input); setSelected(saved.id); }, 'บันทึกร่างแล้ว')) { // a new job opens on its next step
      setForm(null);
      setMonth(input.plan_date.slice(0, 7)); // show the month the work was saved in
      return true;
    }
    return false;
  }

  const move = (item: ContentItem, plan_date: string) => void run(() => post(`content/items/${item.id}/`, { plan_date }), `ย้าย "${item.concept_name || 'ร่างที่ยังไม่ตั้งชื่อ'}" ไปวันที่ ${formatDay(plan_date)} แล้ว`);

  const askLead = (item: ContentItem, path: string) => ask({
    title: 'ส่งให้ผู้ดูแลหลัก', confirmLabel: 'ส่ง',
    description: `"${item.concept_name}" จะถูกส่งกลับไปให้ผู้ดูแลหลักดูโดยไม่ผ่าน AI ระหว่างรอจะแก้ไขไม่ได้`,
    onConfirm: () => { void run(() => post(`content/items/${item.id}/${path}/`), 'ส่งให้ผู้ดูแลหลักแล้ว'); },
  });
  const submit = (item: ContentItem) => straightToLead(item, overview?.revise_to_lead) ? askLead(item, 'submit') : ask({
    title: 'ส่งให้ AI ตรวจ', confirmLabel: 'ส่งตรวจ',
    description: `"${item.concept_name}" จะถูกส่งให้ AI ตรวจเทียบกับ Brand Persona และ Best Practice จาก KaloSight ระหว่างตรวจจะแก้ไขไม่ได้ และการตรวจมีค่าใช้จ่าย Gemini`,
    onConfirm: () => { void run(() => post(`content/items/${item.id}/submit/`), 'ส่งให้ AI ตรวจแล้ว'); },
  });
  const submitDraft = (item: ContentItem) => straightToLead(item, overview?.revise_to_lead) ? askLead(item, 'draft-submit') : ask({
    title: 'ส่งดราฟต์ให้ AI ตรวจ', confirmLabel: 'ส่งตรวจ',
    description: `ดราฟต์ของ "${item.concept_name}" (${item.assets.length} ไฟล์) จะถูกส่งให้ AI ดูและตรวจ ระหว่างตรวจจะเพิ่มหรือลบไฟล์ไม่ได้ และมีค่าใช้จ่าย Gemini ตามขนาดวิดีโอ`,
    onConfirm: () => { void run(() => post(`content/items/${item.id}/draft-submit/`), 'ส่งดราฟต์ให้ AI ตรวจแล้ว'); },
  });
  const withdraw = (item: ContentItem) => void run(() => post(`content/items/${item.id}/withdraw/`), 'ดึงกลับมาแล้ว แก้เสร็จแล้วส่งใหม่ได้เลย');
  const skipAi = (item: ContentItem) => ask({
    title: 'ไม่รอ AI', confirmLabel: user.owner ? 'ตรวจเอง' : 'ส่งให้อนุมัติ',
    description: `"${item.concept_name}" ของ ${item.creator} จะไปรออนุมัติทันที โดยไม่มีคะแนนและคำแนะนำจาก AI`,
    onConfirm: () => { void run(() => post(`content/items/${item.id}/skip-ai/`), user.owner ? 'รอคุณอ่านและอนุมัติ' : 'ส่งให้ผู้ดูแลหลักแล้ว'); },
  });
  const remove = (item: ContentItem) => ask({
    title: 'ลบร่างนี้', confirmLabel: 'ลบร่าง', description: `ลบ "${item.concept_name || 'ร่างที่ยังไม่ตั้งชื่อ'}" ถาวร กู้คืนไม่ได้`,
    onConfirm: () => { void run(() => api(`content/items/${item.id}/`, { method: 'DELETE' }), 'ลบร่างแล้ว'); },
  });
  const approve = (item: ContentItem) => ask({
    title: item.status === 'draft_pending_lead' ? 'อนุมัติดราฟต์' : 'อนุมัติ concept', confirmLabel: 'อนุมัติ',
    description: item.status === 'draft_pending_lead'
      ? `ดราฟต์ "${item.concept_name}" ของ ${item.creator} จะอนุมัติ และไฟล์ดราฟต์จะถูกลบออกจากที่เก็บ แล้วให้ creator แนบหลักฐานการโพสต์`
      : `"${item.concept_name}" ของ ${item.creator} จะเป็น Concept อนุมัติแล้ว`,
    onConfirm: () => { void run(() => post(`content/items/${item.id}/decision/`, { approve: true }), 'อนุมัติแล้ว'); },
  });
  async function reject(form: HTMLFormElement) {
    const comment = String(new FormData(form).get('comment') ?? '').trim();
    if (!comment) return setError('เขียนเหตุผลให้ creator ก่อนส่งกลับ');
    if (rejecting && await run(() => post(`content/items/${rejecting.id}/decision/`, { approve: false, comment }), 'ส่งกลับให้ creator แล้ว')) setRejecting(null);
  }

  const stepOf = (item: ContentItem) => itemStep(item, user, overview?.result_days);
  const select = (item: ContentItem) => { setError(''); setSelected(item.id); };
  const add = (date?: string) => { setError(''); setForm({ date }); };
  const reminder = overview?.reminder;
  const elsewhere = nearestMonth(months, month);
  const now = items?.filter((item) => item.plan_date === today()) ?? [];
  const summary = !items ? 'กำลังโหลดงานของเดือนนี้' : month === currentMonth() && now.length
    ? `วันนี้ลง ${now.length} งาน: ${now.map((item) => item.concept_name || 'ยังไม่ตั้งชื่อ').join(', ')}` : items.length ? `${items.length} งานในเดือนนี้` : 'ยังไม่มีงานในเดือนนี้';
  const toast = <Toast message={notice} onClose={() => setNotice('')} />;
  return <div className="home-wrap run-page content sight-look">
    <header className="flow-head">
      <div>
        <div className="content-month"><h1>{allowed ? monthLabel(month) : 'ปฏิทิน'}</h1>
          {allowed && <div role="group" aria-label="เปลี่ยนเดือน">
            <button type="button" aria-label="เดือนก่อนหน้า" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={22} aria-hidden="true" /></button>
            <button type="button" aria-label="เดือนถัดไป" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={22} aria-hidden="true" /></button>
            {month !== currentMonth() && <button type="button" className="link-button" onClick={() => setMonth(currentMonth())}>กลับเดือนนี้</button>}
          </div>}</div>
        {allowed && !failure && <p>{summary}</p>}
      </div>
      {allowed && <div className="flow-head__tools">
        <Segmented label="มุมมอง" value={view} onChange={setView} options={[{ value: 'month', label: 'ปฏิทิน' }, { value: 'steps', label: 'ตามขั้นตอน' }]} />
        <CalendarMenu operator={user.operator} onPick={setTool} />
        <button type="button" className="btn btn--primary" disabled={!items || busy} onClick={() => add()}><Plus size={16} aria-hidden="true" />เพิ่มงาน</button></div>}
    </header>
    {!allowed ? <p className="content__empty">หน้านี้สำหรับทีมคอนเทนต์ ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลหลักตั้งบัญชีของคุณเป็น creator</p> : <>
      {reminder && <Reminder reminder={reminder} />}
      {overview && <TodoPanel overview={overview} viewer={user} />}
      {failure && <div className="content__failure"><Alert className="mb-0">โหลดงานไม่สำเร็จ: {failure}</Alert>
        <button type="button" className="btn" onClick={() => { setFailure(''); load().catch((reason) => setFailure(errorMessage(reason))); }}>ลองอีกครั้ง</button></div>}
      {error && !form && !rejecting && !picked && <Alert>{error}</Alert>}
      {!items && !failure && <Loading label="กำลังโหลดงานของเดือนนี้" />}
      {items && !items.length && <div className="content__empty content__empty--go"><p>{elsewhere ? `งานที่ใกล้ที่สุดอยู่ในเดือน${monthLabel(elsewhere)}` : 'กดวันที่ในปฏิทินเพื่อวางงานแรก ใส่แค่ชื่อกับวันก่อนได้'}</p>
        {elsewhere && <button type="button" className="btn" onClick={() => setMonth(elsewhere)}>ไปเดือน{monthLabel(elsewhere)}</button>}</div>}
      {items && (view === 'month' ? <Calendar month={month} items={items} selected={selected} stepOf={stepOf} onSelect={select} onAdd={add}
        canMove={(item) => !busy && item.creator === user.username && canEdit(item)} onMove={move} />
        : <Board items={items} stepOf={stepOf} onSelect={select} showCreator={user.operator} owner={user.owner} busy={busy} onApprove={approve} />)}
      <ItemDrawer item={picked} onClose={() => setSelected(undefined)} step={picked ? stepOf(picked) : { turn: 'done', text: '' }} mine={picked?.creator === user.username} operator={user.operator} owner={user.owner}
        direct={!!picked && straightToLead(picked, overview?.revise_to_lead)} showCreator={user.operator} busy={busy} error={form || rejecting ? '' : error} onChanged={() => load()}
        onDraftSubmit={() => picked && submitDraft(picked)} onEdit={() => { setError(''); setForm({ item: picked }); }} onSubmit={() => picked && submit(picked)}
        onDelete={() => picked && remove(picked)} onApprove={() => picked && approve(picked)} onReject={() => { setError(''); setRejecting(picked ?? null); }}
        onWithdraw={() => picked && withdraw(picked)} onSkipAi={() => picked && skipAi(picked)}>{picked && toast}</ItemDrawer>
    </>}
    {form && <ItemFormDialog item={form.item} date={form.date} month={month} who={user.username} busy={busy} error={error} onClose={() => setForm(null)} onSave={save} />}
    {rejecting && <FormDialog title="ส่งกลับให้แก้" submitLabel="ส่งกลับ" busyLabel="กำลังส่ง…" busy={busy} onClose={() => setRejecting(null)} onSubmit={(element) => void reject(element)}>
      <div className="sv-form__field"><label htmlFor="content-comment">เหตุผลที่ส่งกลับ ({rejecting.creator} จะเห็นข้อความนี้)</label>
        <textarea id="content-comment" name="comment" className="textarea" rows={4} maxLength={2000} /></div>
      {error && <p role="alert" className="content-error">{error}</p>}
    </FormDialog>}
    {tool === 'import' && <ImportDialog onClose={() => setTool(undefined)} onSaved={(count, saved) => {
      setTool(undefined);
      setNotice(`เพิ่มร่าง ${count} งานแล้ว`);
      if (saved === month) load().catch(() => undefined); else setMonth(saved);
    }} />}
    {tool === 'notify' && <NoticeDialog onClose={() => setTool(undefined)} onSent={(count) => { setTool(undefined); setNotice(`ส่งแจ้งเตือนถึง ${count} คนแล้ว`); load().catch(() => undefined); }} />}
    {tool === 'schedule' && <ScheduleSettings onClose={() => setTool(undefined)} onSaved={() => { setTool(undefined); setNotice('บันทึกการตั้งค่าแล้ว'); load().catch(() => undefined); }} />}
    {tool === 'persona' && <PersonaDialog onClose={() => setTool(undefined)} onSaved={() => { setTool(undefined); setNotice('บันทึก Persona แล้ว'); }} />}
    {askDialog}
    {!picked && toast}
  </div>;
}
