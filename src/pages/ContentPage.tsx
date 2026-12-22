import { useCallback, useEffect, useState } from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Columns3, FileUp, List, Plus, X } from 'lucide-react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { api, post, type User } from '../api';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { Loading } from '../components/Loading';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/useConfirm';
import { currentMonth, monthLabel, nearestMonth, shiftMonth, statusLabels, straightToLead, type ContentItem, type Overview } from '../features/content/content';
import { ImportDialog } from '../features/content/ImportDialog';
import { ItemCard } from '../features/content/ItemCard';
import { ItemFormDialog, type ItemInput } from '../features/content/ItemFormDialog';
import { NoticeDialog } from '../features/content/NoticeDialog';
import { BriefWaiting, Reminder, ResultsDue, WaitingForLead } from '../features/content/Reminder';
import { ScheduleSettings } from '../features/content/ScheduleSettings';
import { Board, Calendar } from '../features/content/Views';
import { errorMessage } from '../lib/presentation';
import '../styles/retro-library.css';
import '../styles/content.css';

const views = [['board', 'บอร์ด', Columns3], ['list', 'รายการ', List], ['calendar', 'ปฏิทิน', CalendarDays]] as const;

export function ContentPage({ user }: { user: User }) {
  const [params] = useSearchParams();
  const { key: visit } = useLocation(); // new on every click, so the same link works twice
  const linkedMonth = params.get('month'), linkedItem = Number(params.get('item'));
  const [month, setMonth] = useState(currentMonth);
  const [view, setView] = useState<(typeof views)[number][0]>('board');
  const [selected, setSelected] = useState<number>();
  const [items, setItems] = useState<ContentItem[]>();
  const [months, setMonths] = useState<string[]>([]);
  const [overview, setOverview] = useState<Overview>();
  const [persona, setPersona] = useState<{ persona: string; editable: boolean }>();
  const [personaText, setPersonaText] = useState('');
  const [failure, setFailure] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<{ item?: ContentItem; date?: string } | null>(null);
  const [rejecting, setRejecting] = useState<ContentItem | null>(null);
  const [notifying, setNotifying] = useState(false);
  const [importing, setImporting] = useState(false);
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

  useEffect(() => {
    if (!allowed) return;
    api<{ persona: string; editable: boolean }>('content/persona/').then((result) => { setPersona(result); setPersonaText(result.persona); }).catch(() => undefined);
  }, [allowed]);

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
    if (linkedItem) { setSelected(linkedItem); setView((current) => current === 'list' ? 'board' : current); }
  }, [visit]);

  // The details open under the board or calendar; bring them into view.
  const picked = items?.find((item) => item.id === selected);
  useEffect(() => { document.getElementById('content-picked')?.scrollIntoView({ block: 'nearest' }); }, [picked?.id]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError('');
    try { await action(); await load(); setNotice(done); return true; }
    catch (reason) { setError(errorMessage(reason)); return false; }
    finally { setBusy(false); }
  }

  async function save(input: ItemInput) {
    const item = form?.item;
    if (await run(() => item ? post(`content/items/${item.id}/`, input) : post('content/items/', input), 'บันทึกร่างแล้ว')) {
      setForm(null);
      setMonth(input.plan_date.slice(0, 7)); // show the month the work was saved in
    }
  }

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
  async function savePersona() {
    setBusy(true);
    setError('');
    try { setPersona(await post('content/persona/', { persona: personaText })); setNotice('บันทึก Persona แล้ว'); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  const card = (item: ContentItem, open?: boolean) => <ItemCard key={item.id} item={item} open={open} busy={busy} onChanged={() => load()} onDraftSubmit={() => submitDraft(item)}
    mine={item.creator === user.username} owner={!!overview?.owner} direct={straightToLead(item, overview?.revise_to_lead)} showCreator={user.operator}
    onEdit={() => { setError(''); setForm({ item }); }} onSubmit={() => submit(item)} onDelete={() => remove(item)}
    onApprove={() => approve(item)} onReject={() => { setError(''); setRejecting(item); }} />;
  const select = (item: ContentItem) => setSelected(item.id === selected ? undefined : item.id);
  const reminder = overview?.reminder;
  const elsewhere = nearestMonth(months, month);
  const counts = items?.reduce<Record<string, number>>((all, item) => ({ ...all, [item.status]: (all[item.status] ?? 0) + 1 }), {}) ?? {};
  return <div className="home-wrap run-page content">
    <header className="library-head">
      <div className="library-head__copy">
        <h1>ปฏิทินคอนเทนต์</h1>
        <p>วางแผนโพสต์ของเดือนถัดไป ส่งให้ AI ตรวจ แล้วรอผู้ดูแลหลักอนุมัติ</p>
      </div>
      {allowed && <div className="content-actions">
        {user.operator && <button type="button" className="btn" onClick={() => setNotifying(true)}><Bell size={16} aria-hidden="true" />ส่งแจ้งเตือน</button>}
        <button type="button" className="btn" onClick={() => setImporting(true)}><FileUp size={16} aria-hidden="true" />นำเข้า Excel</button>
        <button type="button" className="btn btn--primary" disabled={!items || busy} onClick={() => { setError(''); setForm({}); }}>
        <Plus size={16} aria-hidden="true" />เพิ่มงาน</button></div>}
    </header>
    {!allowed ? <p className="content__empty">หน้านี้สำหรับทีมคอนเทนต์ ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลหลักตั้งบัญชีของคุณเป็น creator</p> : <>
      <BriefWaiting overview={overview} />
      <WaitingForLead overview={overview} />
      <ResultsDue overview={overview} />
      {reminder && <Reminder reminder={reminder} />}
      {failure && <div className="content__failure"><Alert className="mb-0">โหลดงานไม่สำเร็จ: {failure}</Alert>
        <button type="button" className="btn" onClick={() => { setFailure(''); load().catch((reason) => setFailure(errorMessage(reason))); }}>ลองอีกครั้ง</button></div>}
      {error && !form && !rejecting && <Alert>{error}</Alert>}
      <div className="content-month">
        <button type="button" className="btn" aria-label="เดือนก่อนหน้า" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
        <h2>{monthLabel(month)}</h2>
        <button type="button" className="btn" aria-label="เดือนถัดไป" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
        {view === 'list' && <p>{Object.entries(counts).map(([status, count]) => `${statusLabels[status as keyof typeof statusLabels]} ${count}`).join(' · ')}</p>}
        <div className="content-views" role="group" aria-label="มุมมอง">{views.map(([key, label, Icon]) =>
          <button key={key} type="button" className="btn" aria-pressed={view === key} onClick={() => setView(key)}><Icon size={16} aria-hidden="true" />{label}</button>)}</div>
      </div>
      {!items && !failure && <Loading label="กำลังโหลดงานของเดือนนี้" />}
      {items && !items.length && <div className="content__empty content__empty--go"><p>{monthLabel(month)} ยังไม่มีงาน {elsewhere ? `งานที่ใกล้ที่สุดอยู่ในเดือน${monthLabel(elsewhere)}` : 'กด "เพิ่มงาน" เพื่อวางแผนโพสต์แรก'}</p>
        {elsewhere && <button type="button" className="btn" onClick={() => setMonth(elsewhere)}>ไปเดือน{monthLabel(elsewhere)}</button>}</div>}
      {items && <>
        {view === 'list' && !!items.length && <ul className="content-list">{items.map((item) => card(item))}</ul>}
        {view === 'board' && <Board items={items} selected={selected} onSelect={select} owner={!!overview?.owner} busy={busy} onApprove={approve} />}
        {view === 'calendar' && <Calendar month={month} items={items} selected={selected} onSelect={select} onAdd={(date) => { setError(''); setForm({ date }); }} />}
        {view !== 'list' && picked && <section id="content-picked" className="content-picked" aria-label="รายละเอียดงาน">
          <button type="button" className="btn" onClick={() => setSelected(undefined)}><X size={16} aria-hidden="true" />ปิดรายละเอียด</button>
          <ul className="content-list">{card(picked, true)}</ul>
        </section>}
      </>}
      {user.operator && <ScheduleSettings onSaved={() => { setNotice('บันทึกการตั้งค่าแล้ว'); load().catch(() => undefined); }} />}
      {persona && <details className="content-persona">
        <summary>Brand Persona ที่ AI ใช้ตรวจ</summary>
        <textarea className="textarea" rows={8} readOnly={!persona.editable} value={personaText} maxLength={12000}
          aria-label="Brand Persona" onChange={(event) => setPersonaText(event.target.value)} />
        {persona.editable ? <button type="button" className="btn btn--primary" disabled={busy || personaText === persona.persona} onClick={() => void savePersona()}>บันทึก Persona</button>
          : <p>เฉพาะผู้ดูแลหลักที่แก้ได้</p>}
      </details>}
    </>}
    {form && <ItemFormDialog item={form.item} date={form.date} month={month} busy={busy} error={error} onClose={() => setForm(null)} onSave={(input) => void save(input)} />}
    {rejecting && <FormDialog title="ส่งกลับให้แก้" submitLabel="ส่งกลับ" busyLabel="กำลังส่ง…" busy={busy} onClose={() => setRejecting(null)} onSubmit={(element) => void reject(element)}>
      <div className="sv-form__field"><label htmlFor="content-comment">เหตุผลที่ส่งกลับ ({rejecting.creator} จะเห็นข้อความนี้)</label>
        <textarea id="content-comment" name="comment" className="textarea" rows={4} maxLength={2000} /></div>
      {error && <p role="alert" className="content-error">{error}</p>}
    </FormDialog>}
    {importing && <ImportDialog onClose={() => setImporting(false)} onSaved={(count, saved) => {
      setImporting(false);
      setNotice(`เพิ่มร่าง ${count} งานแล้ว`);
      if (saved === month) load().catch(() => undefined); else setMonth(saved);
    }} />}
    {notifying && <NoticeDialog onClose={() => setNotifying(false)} onSent={(count) => { setNotifying(false); setNotice(`ส่งแจ้งเตือนถึง ${count} คนแล้ว`); load().catch(() => undefined); }} />}
    {askDialog}
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}
