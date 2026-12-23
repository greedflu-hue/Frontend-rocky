import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, CalendarDays, Check, Send, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, post, type User } from '../../api';
import { Alert } from '../../components/Alert';
import { LinkedText } from '../../components/LinkedText';
import { Loading } from '../../components/Loading';
import { useConfirm } from '../../components/useConfirm';
import { errorMessage, formatDate } from '../../lib/presentation';
import type { BrandProfile } from '../brands/brands';
import { ProductPicker } from '../brands/ProductPicker';
import { itemPath, platformList } from '../content/content';
import { aiEmpty, aiFacts, aiFields, aiUntouched, angleText, briefStatus, daysLeft, filled, isFilled, momentLabel, needed, openChanges, parts, type Angle, type Brief, type BriefData } from './brief';
import { useBrief } from './useBrief';

type FieldSpec = (typeof parts)[number]['groups'][number]['fields'][number];

const valueLabel = (field: FieldSpec, value: string | string[] | undefined) => !isFilled(value) ? 'เว้นว่าง'
  : Array.isArray(value) ? value.join(' · ') : field.type === 'moment' ? momentLabel(value!) : value!;

/** What the KOL wants changed, old value first. */
function Proposed({ data, proposal, keys }: { data: BriefData; proposal: BriefData; keys: string[] }) {
  return <dl className="brief-proposed">{parts.flatMap((part) => part.groups.flatMap((group) => group.fields.filter((field) => keys.includes(field.key))
    .map((field) => <div key={field.key}><dt>{group.title} · {field.label}</dt>
      <dd>{isFilled(data[field.key]) && <del>{valueLabel(field, data[field.key])}</del>}<ins>{valueLabel(field, proposal[field.key])}</ins></dd></div>)))}</dl>;
}

function Field({ field, data, marked, editable, onEdit }: {
  field: FieldSpec; data: BriefData; marked: boolean; editable: boolean; onEdit: (value: string | string[]) => void;
}) {
  const id = `brief-${field.key}`;
  const value = data[field.key];
  const text = typeof value === 'string' ? value : '';
  const chosen = Array.isArray(value) ? value : [];
  if (!editable) return <div className="brief-field" data-marked={marked || undefined}><dt>{field.label}</dt>
    <dd>{!isFilled(value) ? <span className="brief-none">ลบออกแล้ว</span> : field.type === 'platforms' ? chosen.join(' · ')
      : field.type === 'moment' ? momentLabel(text) : <LinkedText text={text} />}</dd></div>;
  if (field.type === 'platforms') return <fieldset className="sv-form__field content-platforms" data-marked={marked || undefined}><legend>{field.label}</legend>
    {platformList.map((name) => <label key={name}><input type="checkbox" checked={chosen.includes(name)}
      onChange={(event) => onEdit(platformList.filter((entry) => entry === name ? event.target.checked : chosen.includes(entry)))} />{name}</label>)}</fieldset>;
  return <div className="sv-form__field" data-marked={marked || undefined}><label htmlFor={id}>{field.label}</label>
    {field.rows ? <textarea id={id} className="textarea" rows={field.rows} maxLength={field.max} placeholder={field.hint} value={text} onChange={(event) => onEdit(event.target.value)} />
      : <input id={id} className="input" type={field.type === 'moment' ? 'datetime-local' : 'text'} maxLength={field.max} placeholder={field.hint} value={text}
        onChange={(event) => onEdit(event.target.value)} />}
    {field.suggestions && <div className="brief-suggest" role="group" aria-label={`ตัวเลือก${field.label}`}>{field.suggestions.map((word) => {
      const words = text.split(' / ').filter(Boolean), on = words.includes(word);
      return <button key={word} type="button" className="btn" aria-pressed={on} onClick={() => onEdit((on ? words.filter((entry) => entry !== word) : [...words, word]).join(' / '))}>{word}</button>;
    })}</div>}
  </div>;
}

export function BriefDetail({ id, user, onBack, onDone }: { id: number; user: User; onBack: () => void; onDone: (text: string) => void }) {
  const { brief, data, dirty, marked, failure, saveError, edit, flush, show } = useBrief(id);
  const [part, setPart] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proposing, setProposing] = useState(false);
  const [draft, setDraft] = useState<BriefData>({}); // a KOL's changes, sent only when they say so
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [direction, setDirection] = useState<string>(); // what the manager wants from the AI; until typed, what the last request said
  const [ask, askDialog] = useConfirm();
  const [brands, setBrands] = useState<BrandProfile[]>([]); // without them the product fields are typed by hand
  useEffect(() => { if (user.operator) api<{ brands: BrandProfile[] }>('content/brands/').then((result) => setBrands(result.brands), () => undefined); }, [user.operator]);
  const log = useRef<HTMLUListElement>(null);
  const count = brief?.messages.length;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [count]);

  const unsent = Object.keys(draft).length > 0 || !!comment.trim();
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  const discard = () => { setProposing(false); setDraft({}); setComment(''); setError(''); };
  const leave = (go: () => void) => unsent ? ask({ title: 'ทิ้งสิ่งที่แก้ไว้', confirmLabel: 'ทิ้งที่แก้', description: 'สิ่งที่แก้ไว้ยังไม่ได้ส่งให้ผู้ดูแล', onConfirm: go }) : go();
  const back = <button type="button" className="btn" onClick={() => leave(onBack)}><ArrowLeft size={16} aria-hidden="true" />บรีฟทั้งหมด</button>;
  if (!brief) return failure ? <><Alert>เปิดบรีฟไม่สำเร็จ: {failure}</Alert>{back}</> : <Loading label="กำลังเปิดบรีฟ" />;
  const editable = user.operator, mine = brief.kol === user.username;
  const status = briefStatus(brief);
  const suggesting = proposing && mine && brief.status === 'sent', writing = editable || suggesting;
  const form: BriefData = suggesting ? { ...data, ...draft } : data;
  const proposal = suggesting ? draft : brief.proposal ?? {}, open = openChanges(data, proposal);
  // A reader gets what is written, plus one line naming the sections left empty; a field just emptied stays until its highlight ends.
  const shown = (field: FieldSpec) => writing || isFilled(data[field.key]) || marked.includes(field.key);
  const blank = parts[part].groups.filter((group) => !group.fields.some(shown)).map((group) => group.title);
  const ai = editable && !brief.item ? brief.ai : undefined, aiBusy = ai?.status === 'queued' || ai?.status === 'running';
  const drafted = ai ? openChanges(data, ai.fields) : [], ready = ai ? aiUntouched(data, ai) : [], empty = aiEmpty(data);
  const doubtful = drafted.filter((key) => ai?.checks[key]).length, angles = ai?.angles ?? [], wish = direction ?? ai?.direction ?? '';
  const facts = aiFacts.filter(([key]) => !isFilled(data[key]));
  const moment = (key: string) => typeof data[key] === 'string' ? data[key] : '';

  async function run(path: string, body: object, done: string) {
    setBusy(true);
    setError('');
    try {
      if (!await flush()) return false;
      show(await post<Brief>(`content/briefs/${id}/${path}/`, body));
      if (done) onDone(done);
      return true;
    } catch (reason) { setError(errorMessage(reason)); return false; }
    finally { setBusy(false); }
  }
  async function remove(done: string) {
    try { await api(`content/briefs/${id}/`, { method: 'DELETE' }); onDone(done); onBack(); }
    catch (reason) { setError(errorMessage(reason)); }
  }
  const askAi = (fields: string[], wanted = wish) => { setDirection(wanted); void run('ai-draft', { fields, direction: wanted }, ''); };
  const askAngles = () => { setDirection(wish); void run('ai-draft', { angles: true, direction: wish }, ''); };
  const chooseAngle = (angle: Angle) => { askAi(empty.length ? empty : aiFields, angleText(angle)); setPart(parts.length - 1); }; // the scenes are where the story shows
  // A new request replaces the last answer, so the drafts nobody has used yet would be gone.
  const askOne = (key: string) => drafted.length ? ask({ title: 'ให้ AI เขียนช่องนี้ใหม่', confirmLabel: 'เขียนใหม่',
    description: `ร่างอีก ${drafted.length} ช่องที่ยังไม่ได้ใช้จะหายไป ถ้าอยากเก็บ ให้กดใช้ก่อน`, onConfirm: () => askAi([key]) }) : askAi([key]);
  async function closeAi() {
    setBusy(true);
    setError('');
    try { if (await flush()) show(await api<Brief>(`content/briefs/${id}/ai-draft/`, { method: 'DELETE' })); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const has = needed.filter(([key]) => isFilled(data[key])).length;
  const goTo = (key: string) => {
    setPart(Math.max(0, parts.findIndex((entry) => entry.groups.some((group) => group.fields.some((field) => field.key === key)))));
    window.setTimeout(() => (document.getElementById(`brief-${key}`) ?? document.querySelector<HTMLInputElement>('.content-platforms input'))?.focus()); // once the part is drawn
  };
  const send = (take: string[] = []) => ask({ title: 'ส่งบรีฟให้ KOL', confirmLabel: 'ส่งบรีฟ', description: `${brief.kol} จะเห็นบรีฟนี้ทุกส่วน รวมค่าใช้จ่าย หลังส่งแล้วยังแก้ได้ และ KOL จะเห็นที่แก้ทันที`,
    onConfirm: () => { for (const key of take) edit(key, proposal[key]!); void run('send', {}, 'ส่งบรีฟให้ KOL แล้ว'); } });
  const cancel = <button type="button" className="btn" disabled={busy} onClick={() => ask({ title: 'ยกเลิกบรีฟนี้', confirmLabel: 'ยกเลิกบรีฟ',
    description: `บรีฟ "${brief.campaign}" และข้อความทั้งหมดจะถูกลบถาวร กู้คืนไม่ได้ และ ${brief.kol} จะได้รับแจ้งว่าไม่ต้องทำต่อ`, onConfirm: () => void remove('ยกเลิกบรีฟแล้ว') })}>
    <Trash2 size={16} aria-hidden="true" />ยกเลิกบรีฟ</button>;
  const accept = () => ask({ title: 'รับงานนี้', confirmLabel: 'รับงาน', description: `งาน "${brief.campaign}" จะเข้าปฏิทินคอนเทนต์ของคุณวันที่ ${momentLabel(brief.post_at)} พร้อม Story Board จากบรีฟ`,
    onConfirm: () => { void run('reply', { accept: true }, 'รับงานแล้ว งานอยู่ในปฏิทินคอนเทนต์'); } });

  return <>
    <div className="brief-bar">{back}
      <p role="status">{saveError ? '' : dirty ? 'กำลังบันทึก…' : failure ? 'ขาดการเชื่อมต่อ กำลังลองใหม่' : `${editable ? 'บันทึกแล้ว · ' : ''}${brief.updated_by ?? brief.manager} แก้ล่าสุด ${formatDate(brief.updated_at)}`}</p></div>
    <header className="brief-head"><div><h1>{typeof data.campaign === 'string' && data.campaign || 'ยังไม่ตั้งชื่อแคมเปญ'}</h1>
      <p>KOL <b>{brief.kol}</b> · ผู้ดูแล <b>{brief.manager}</b></p></div>
      <span className="content-status" data-state={status.state}>{status.label}</span></header>
    <dl className="brief-key">
      {[['วันนัดส่งดราฟต์', 'draft_due'], ['วันและเวลาโพสต์', 'post_at']].map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{momentLabel(moment(key)) || 'ยังไม่กำหนด'} <small>{daysLeft(moment(key))}</small></dd></div>)}
      <div><dt>แพลตฟอร์ม</dt><dd>{data.platforms?.join(' · ') || 'ยังไม่เลือก'}</dd></div>
      <div><dt>งานที่ต้องส่ง</dt><dd>{moment('scope') || 'ยังไม่ระบุ'}</dd></div></dl>
    {saveError && <div className="content__failure"><Alert className="mb-0">ยังไม่ได้บันทึก: {saveError}</Alert><button type="button" className="btn" onClick={() => void flush()}>บันทึกอีกครั้ง</button></div>}
    {error && !suggesting && <Alert>{error}</Alert>}
    <div className="brief-layout">
      <div>
        {!!angles.length && <section className="brief-angles" aria-labelledby="brief-angles"><h2 id="brief-angles" tabIndex={-1}>เลือกมุมเล่าของคลิปนี้</h2>
          <p>เลือกแล้ว AI จะร่างทุกฉากให้เล่าเรื่องเดียวกัน ข้อความที่กรอกไว้แล้วจะไม่เปลี่ยน</p>
          <ol>{angles.map((angle) => <li key={angle.title}><h3>{angle.title}</h3><blockquote>{angle.hook}</blockquote>
            <dl><div><dt>คนดู</dt><dd>{angle.audience}</dd></div><div><dt>ถ่ายให้เห็น</dt><dd>{angle.proof}</dd></div><div><dt>ทำไมน่าจะได้ผล</dt><dd>{angle.why}</dd></div></dl>
            <button type="button" className="btn btn--primary" disabled={busy} aria-label={`ร่างบรีฟจากมุม ${angle.title}`} onClick={() => chooseAngle(angle)}>ร่างจากมุมนี้</button></li>)}</ol></section>}
        <nav className="brief-parts" aria-label="ส่วนของบรีฟ">{parts.map((entry, index) => {
          const { done, all } = filled(entry, form);
          const changed = entry.groups.some((group) => group.fields.some((field) => marked.includes(field.key)));
          const offered = entry.groups.flatMap((group) => group.fields).filter((field) => drafted.includes(field.key)).length;
          const asked = entry.groups.flatMap((group) => group.fields).filter((field) => open.includes(field.key)).length;
          return <button key={entry.title} type="button" aria-current={part === index ? 'step' : undefined} data-marked={changed || asked > 0 || undefined} onClick={() => setPart(index)}>
            <b>{String(index + 1).padStart(2, '0')} {entry.title}</b><small>{changed ? 'เพิ่งมีการแก้' : asked ? `เสนอแก้ ${asked} ช่อง` : offered ? `AI ร่าง ${offered} ช่อง` : writing ? `กรอกแล้ว ${done}/${all}` : done ? `${done} หัวข้อ` : 'ยังไม่มีข้อมูล'}</small></button>;
        })}</nav>
        <div className="brief-groups">{parts[part].groups.map((group, index) => {
          const slot = index + 1;
          if (!group.fields.some(shown)) return null;
          const fields = group.fields.filter(shown).map((field) => <Fragment key={field.key}>
            <Field field={field} data={form} marked={marked.includes(field.key) || (suggesting && open.includes(field.key))} editable={writing}
              onEdit={(value) => suggesting ? setDraft((before) => ({ ...before, [field.key]: value })) : edit(field.key, value)} />
            {editable && open.includes(field.key) && <div className="brief-offer"><p><b>{brief.kol} เสนอ</b> {valueLabel(field, proposal[field.key])}</p>
              <button type="button" className="btn" aria-label={`ใช้ค่าที่เสนอ: ${field.label}`} onClick={() => edit(field.key, proposal[field.key]!)}>ใช้ค่านี้</button></div>}
            {ai && drafted.includes(field.key) ? <div className="brief-offer" data-ai><p><b>AI ร่าง</b> {ai.fields[field.key]}
              {ai.checks[field.key] && <small>ตรวจก่อนใช้: ไม่พบ {ai.checks[field.key].map((entry) => `“${entry}”`).join(', ')} ในบรีฟหรือข้อมูลแบรนด์</small>}</p>
              <button type="button" className="btn" aria-label={`ใช้ร่างของ AI: ${group.title} ${field.label}`} onClick={() => edit(field.key, ai.fields[field.key])}>ใช้ค่านี้</button></div>
              : editable && !brief.item && aiFields.includes(field.key) && <button type="button" className="brief-ai-one" disabled={busy || aiBusy} aria-label={`ให้ AI ช่วยเขียน: ${group.title} ${field.label}`}
                onClick={() => askOne(field.key)}>{aiBusy && ai?.asked.includes(field.key) ? 'AI กำลังร่าง' : isFilled(data[field.key]) ? 'ให้ AI ปรับข้อความ' : 'ให้ AI ช่วยเขียน'}</button>}
          </Fragment>);
          return <section key={group.title}><h2>{group.title}</h2>
            {editable && part === 1 && !!brands.length && <ProductPicker slot={slot} brands={brands} brandName={String(data[`product_${slot}_brand`] ?? '')} productName={String(data[`product_${slot}_name`] ?? '')}
              onPick={(fields) => { for (const [key, value] of Object.entries(fields)) edit(key, value); if (slot === 1 && !isFilled(data.main_product)) edit('main_product', fields.product_1_name); }} />}
            {writing ? fields : <dl>{fields}</dl>}</section>;
        })}</div>
        {!writing && !!blank.length && <p className="brief-blank">ผู้ดูแลยังไม่ได้ใส่ {blank.join(', ')} ถ้าต้องใช้ ถามได้ในข้อความ</p>}
      </div>
      <aside className="brief-side">
        <section><h2>ขั้นต่อไป</h2>
          {brief.item ? <><p>งานนี้อยู่ในปฏิทินคอนเทนต์แล้ว ส่ง concept ดราฟต์ และหลักฐานการโพสต์ต่อที่นั่น</p>
            <Link className="btn btn--primary" to={itemPath(brief.item)}><CalendarDays size={16} aria-hidden="true" />เปิดงานในปฏิทิน</Link></>
            : suggesting ? <><p>แก้ในช่องที่ต้องการได้ทั้ง 4 ส่วน บรีฟจะเปลี่ยนเมื่อผู้ดูแลกดใช้</p>
              {!!open.length && <Proposed data={data} proposal={draft} keys={open} />}
              <div className="sv-form__field"><label htmlFor="brief-comment">ข้อความถึงผู้ดูแล</label>
                <textarea id="brief-comment" className="textarea" rows={3} maxLength={2000} placeholder="เช่น เหตุผลที่ขอแก้" value={comment} onChange={(event) => setComment(event.target.value)} /></div>
              {error && <p role="alert" className="content-error">{error}</p>}
              <button type="button" className="btn btn--primary" disabled={busy || (!open.length && !comment.trim())} onClick={async () => {
                if (await run('reply', { accept: false, comment, changes: Object.fromEntries(open.map((key) => [key, draft[key]])) }, 'ส่งให้ผู้ดูแลแล้ว')) discard();
              }}><Send size={16} aria-hidden="true" />{open.length ? `ส่งที่แก้ ${open.length} ช่อง` : 'ส่งให้ผู้ดูแล'}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => leave(discard)}>ยกเลิกการแก้</button></>
            : brief.status === 'sent' ? mine ? <><p>อ่านบรีฟให้ครบทั้ง 4 ส่วน แล้วตอบรับหรือขอให้แก้</p>
              <button type="button" className="btn btn--primary" disabled={busy} onClick={accept}><Check size={16} aria-hidden="true" />รับงาน</button>
              <button type="button" className="btn" disabled={busy} onClick={() => { setError(''); setProposing(true); }}>ขอให้แก้</button></>
              : <><p>รอ {brief.kol} ตอบรับ ระหว่างนี้ยังแก้บรีฟได้</p>{editable && cancel}</>
              : editable ? <><div className="brief-meter" aria-hidden="true"><i style={{ '--done': has / needed.length } as CSSProperties} /></div>
                <p>ข้อมูลที่ต้องมีก่อนส่ง ครบ {has} จาก {needed.length}</p>
                <ul className="brief-needs">{needed.map(([key, label]) => <li key={key}>{isFilled(data[key]) ? <span data-done><Check aria-hidden="true" />{label}<span className="sr-only"> ครบแล้ว</span></span>
                  : <button type="button" onClick={() => goTo(key)}><Check aria-hidden="true" />{label}<span className="sr-only"> ยังไม่ได้กรอก กดเพื่อไปที่ช่อง</span></button>}</li>)}</ul>
                <p>{brief.status === 'draft' ? 'KOL ยังไม่เห็นบรีฟนี้จนกว่าจะกดส่ง' : open.length ? `${brief.kol} เสนอแก้ ${open.length} ช่อง` : 'แก้ตามที่ KOL ขอ แล้วส่งอีกครั้ง'}</p>
                {!!open.length && <><Proposed data={data} proposal={proposal} keys={open} />
                  <button type="button" className="btn btn--primary" disabled={busy} onClick={() => send(open)}><Check size={16} aria-hidden="true" />ใช้ทั้งหมดแล้วส่งอีกครั้ง</button></>}
                <button type="button" className={open.length ? 'btn' : 'btn btn--primary'} disabled={busy} onClick={() => send()}><Send size={16} aria-hidden="true" />{brief.status === 'draft' ? 'ส่งให้ KOL' : open.length ? 'ส่งโดยไม่ใช้ที่เหลือ' : 'ส่งอีกครั้ง'}</button>
                {brief.status === 'draft' && <button type="button" className="btn" disabled={busy} onClick={() => ask({ title: 'ลบบรีฟนี้', confirmLabel: 'ลบบรีฟ', description: `ลบบรีฟ "${brief.campaign}" ถาวร กู้คืนไม่ได้`, onConfirm: () => void remove('ลบบรีฟแล้ว') })}>
                  <Trash2 size={16} aria-hidden="true" />ลบบรีฟ</button>}{brief.status === 'changes_requested' && cancel}</>
                : <><p>รอผู้ดูแลแก้บรีฟตามที่ขอ</p>{!!open.length && <Proposed data={data} proposal={proposal} keys={open} />}</>}
        </section>
        {editable && !brief.item && <section aria-live="polite"><h2>ให้ AI ช่วยร่าง</h2>
          {!aiBusy && <div className="sv-form__field"><label htmlFor="brief-wish">อยากให้คลิปเล่าแบบไหน (ไม่บังคับ)</label>
            <textarea id="brief-wish" className="textarea" rows={3} maxLength={1000} placeholder="เช่น คนแต่งตาไม่เก่งที่ต้องรีบไปทำงาน ให้ตลกนิดหน่อย" value={wish} onChange={(event) => setDirection(event.target.value)} /></div>}
          {!ai ? <><p>AI เสนอมุมเล่า 3 แบบจากข้อมูลสินค้าและคลิปที่ขายดีในระบบ ให้เลือกก่อนร่าง หรือให้ร่างเลยก็ได้</p>
            {!!facts.length && <div><p>กรอกก่อนแล้วร่างจะตรงขึ้น</p><ul className="brief-needs">{facts.map(([key, label]) => <li key={key}><button type="button" onClick={() => goTo(key)}>{label}</button></li>)}</ul></div>}
            <button type="button" className="btn btn--primary" disabled={busy} onClick={askAngles}>เสนอมุมเล่า 3 แบบ</button>
            {empty.length ? <button type="button" className="btn" disabled={busy} onClick={() => askAi(empty)}>ร่างช่องที่ว่าง {empty.length} ช่องเลย</button>
              : <p>ช่องที่ AI ช่วยได้กรอกครบแล้ว ถ้าอยากปรับ กดใต้ช่องนั้น</p>}</>
            : aiBusy ? <><p>{ai.asked.length ? `AI กำลังร่าง ${ai.asked.length} ช่อง` : 'AI กำลังคิดมุมเล่า'} ปกติไม่เกิน 1 นาที ระหว่างนี้กรอกช่องอื่นต่อได้</p><button type="button" className="btn" disabled={busy} onClick={() => void closeAi()}>ยกเลิก</button></>
            : ai.status === 'failed' ? <><p>{ai.message}</p><button type="button" className="btn" disabled={busy} onClick={() => ai.asked.length ? askAi(ai.asked) : askAngles()}>ลองใหม่</button>
              <button type="button" className="btn" disabled={busy} onClick={() => void closeAi()}>กรอกเอง</button></>
            : angles.length ? <><p>มีมุมเล่าให้เลือก {angles.length} แบบ อยู่เหนือช่องกรอก</p>
              <button type="button" className="btn btn--primary" onClick={() => { const title = document.getElementById('brief-angles'); title?.scrollIntoView(); title?.focus({ preventScroll: true }); }}>ดูมุมเล่า</button><button type="button" className="btn" disabled={busy} onClick={askAngles}>คิดมุมใหม่</button>
              {!!ai.missing.length && <div><p>มุมเล่าจะดีขึ้นถ้าเติม</p><ul className="brief-missing">{ai.missing.map((entry) => <li key={entry}>{entry}</li>)}</ul></div>}
              <button type="button" className="btn" disabled={busy} onClick={() => void closeAi()}>ปิด</button></>
            : <><p>{drafted.length ? `ร่างแล้ว ${drafted.length} ช่อง อ่านใต้แต่ละช่องก่อนใช้` : 'ใช้ร่างครบแล้ว'}</p>
              {!!ai.missing.length && <div><p>ร่างจะดีขึ้นถ้าเติม</p><ul className="brief-missing">{ai.missing.map((entry) => <li key={entry}>{entry}</li>)}</ul></div>}
              {!!ready.length && <button type="button" className="btn btn--primary" disabled={busy} onClick={() => { for (const key of ready) edit(key, ai.fields[key]); }}>ใช้ทั้ง {ready.length} ช่อง</button>}
              {!!doubtful && <p>มี {doubtful} ช่องที่ต้องตรวจก่อน กดใช้ทีละช่องใต้ช่องนั้น</p>}
              <button type="button" className="btn" disabled={busy} onClick={() => void closeAi()}>{drafted.length ? 'ไม่ใช้ร่างที่เหลือ' : 'ปิด'}</button></>}
        </section>}
        <section><h2>ข้อความ</h2>
          {brief.messages.length ? <ul ref={log} className="brief-log" aria-live="polite">{brief.messages.map((entry) => <li key={entry.id} data-mine={entry.author === user.username || undefined}>
            <small>{entry.author} · {formatDate(entry.created_at)}</small><p>{entry.text}</p></li>)}</ul>
            : <p>{brief.status === 'draft' ? 'KOL จะเห็นข้อความหลังส่งบรีฟ' : 'ยังไม่มีข้อความ ถามเรื่องงานได้ที่นี่'}</p>}
          <form onSubmit={async (event) => { event.preventDefault(); if (message.trim() && await run('messages', { text: message }, '')) setMessage(''); }}>
            <textarea className="textarea" rows={2} maxLength={2000} aria-label="เขียนข้อความ" placeholder="เขียนข้อความ" value={message} onChange={(event) => setMessage(event.target.value)} />
            <button type="submit" className="btn" disabled={busy || !message.trim()}>ส่งข้อความ</button></form>
        </section>
      </aside>
    </div>
    {askDialog}
  </>;
}
