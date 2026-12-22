import { Fragment, useEffect, useRef, useState } from 'react';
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
import { briefStatus, daysLeft, filled, isFilled, momentLabel, openChanges, parts, type Brief, type BriefData } from './brief';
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
        <nav className="brief-parts" aria-label="ส่วนของบรีฟ">{parts.map((entry, index) => {
          const { done, all } = filled(entry, form);
          const changed = entry.groups.some((group) => group.fields.some((field) => marked.includes(field.key)));
          const asked = entry.groups.flatMap((group) => group.fields).filter((field) => open.includes(field.key)).length;
          return <button key={entry.title} type="button" aria-current={part === index ? 'step' : undefined} data-marked={changed || asked > 0 || undefined} onClick={() => setPart(index)}>
            <b>{String(index + 1).padStart(2, '0')} {entry.title}</b><small>{changed ? 'เพิ่งมีการแก้' : asked ? `เสนอแก้ ${asked} ช่อง` : writing ? `กรอกแล้ว ${done}/${all}` : done ? `${done} หัวข้อ` : 'ยังไม่มีข้อมูล'}</small></button>;
        })}</nav>
        <div className="brief-groups">{parts[part].groups.map((group, index) => {
          const slot = index + 1;
          if (!group.fields.some(shown)) return null;
          const fields = group.fields.filter(shown).map((field) => <Fragment key={field.key}>
            <Field field={field} data={form} marked={marked.includes(field.key) || (suggesting && open.includes(field.key))} editable={writing}
              onEdit={(value) => suggesting ? setDraft((before) => ({ ...before, [field.key]: value })) : edit(field.key, value)} />
            {editable && open.includes(field.key) && <div className="brief-offer"><p><b>{brief.kol} เสนอ</b> {valueLabel(field, proposal[field.key])}</p>
              <button type="button" className="btn" aria-label={`ใช้ค่าที่เสนอ: ${field.label}`} onClick={() => edit(field.key, proposal[field.key]!)}>ใช้ค่านี้</button></div>}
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
              : editable ? <><p>{brief.status === 'draft' ? 'KOL ยังไม่เห็นบรีฟนี้ กรอกภาพรวมให้ครบแล้วกดส่ง' : open.length ? `${brief.kol} เสนอแก้ ${open.length} ช่อง` : 'แก้ตามที่ KOL ขอ แล้วส่งอีกครั้ง'}</p>
                {!!open.length && <><Proposed data={data} proposal={proposal} keys={open} />
                  <button type="button" className="btn btn--primary" disabled={busy} onClick={() => send(open)}><Check size={16} aria-hidden="true" />ใช้ทั้งหมดแล้วส่งอีกครั้ง</button></>}
                <button type="button" className={open.length ? 'btn' : 'btn btn--primary'} disabled={busy} onClick={() => send()}><Send size={16} aria-hidden="true" />{brief.status === 'draft' ? 'ส่งให้ KOL' : open.length ? 'ส่งโดยไม่ใช้ที่เหลือ' : 'ส่งอีกครั้ง'}</button>
                {brief.status === 'draft' && <button type="button" className="btn" disabled={busy} onClick={() => ask({ title: 'ลบบรีฟนี้', confirmLabel: 'ลบบรีฟ', description: `ลบบรีฟ "${brief.campaign}" ถาวร กู้คืนไม่ได้`, onConfirm: () => void remove('ลบบรีฟแล้ว') })}>
                  <Trash2 size={16} aria-hidden="true" />ลบบรีฟ</button>}{brief.status === 'changes_requested' && cancel}</>
                : <><p>รอผู้ดูแลแก้บรีฟตามที่ขอ</p>{!!open.length && <Proposed data={data} proposal={proposal} keys={open} />}</>}
        </section>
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
