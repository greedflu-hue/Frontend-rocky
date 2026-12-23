import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Send, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, post, type User } from '../../api';
import { Alert } from '../../components/Alert';
import { Loading } from '../../components/Loading';
import { useConfirm } from '../../components/useConfirm';
import { errorMessage, formatDate } from '../../lib/presentation';
import type { BrandProfile } from '../brands/brands';
import { ProductPicker } from '../brands/ProductPicker';
import { dueText, itemPath } from '../content/content';
import { DayTile, RoadLine } from '../content/Progress';
import { aiEmpty, aiFacts, aiFields, aiUntouched, angleText, briefStage, briefStep, filled, isFilled, momentLabel, needed, openChanges, parts, type Angle, type Brief, type BriefData } from './brief';
import { BriefAi } from './BriefAi';
import { Field, Fold, Proposed, valueLabel } from './BriefFields';
import { BriefMessages } from './BriefMessages';
import { BriefSheet } from './BriefSheet';
import { useBrief } from './useBrief';

const READ = parts.length; // the step after the four parts: the whole brief, as the KOL sees it

export function BriefDetail({ id, user, onBack, onDone }: { id: number; user: User; onBack: () => void; onDone: (text: string) => void }) {
  const { brief, data, dirty, marked, failure, saveError, edit, flush, show } = useBrief(id);
  const [picked, setPicked] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proposing, setProposing] = useState(false);
  const [draft, setDraft] = useState<BriefData>({}); // a KOL's changes, sent only when they say so
  const [comment, setComment] = useState('');
  const [direction, setDirection] = useState<string>(); // what the manager wants from the AI; until typed, what the last request said
  const [ask, askDialog] = useConfirm();
  const [brands, setBrands] = useState<BrandProfile[]>([]); // without them the product fields are typed by hand
  useEffect(() => { if (user.operator) api<{ brands: BrandProfile[] }>('content/brands/').then((result) => setBrands(result.brands), () => undefined); }, [user.operator]);

  const unsent = Object.keys(draft).length > 0 || !!comment.trim();
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  const discard = () => { setProposing(false); setDraft({}); setComment(''); setError(''); };
  const leave = (go: () => void) => unsent ? ask({ title: 'ทิ้งสิ่งที่แก้ไว้', confirmLabel: 'ทิ้งที่แก้', description: 'สิ่งที่แก้ไว้ยังไม่ได้ส่งให้ผู้ดูแล', onConfirm: go }) : go();
  const back = <button type="button" className="link-button" onClick={() => leave(onBack)}><ArrowLeft size={18} aria-hidden="true" />บรีฟทั้งหมด</button>;
  if (!brief) return failure ? <><Alert>เปิดบรีฟไม่สำเร็จ: {failure}</Alert>{back}</> : <Loading label="กำลังเปิดบรีฟ" />;
  const editable = user.operator, mine = brief.kol === user.username, unsentBrief = brief.status === 'draft' || brief.status === 'changes_requested';
  const suggesting = proposing && mine && brief.status === 'sent', writing = editable || suggesting;
  // Writing goes part by part and ends with reading it all; whoever only reads gets the whole brief at once.
  const part = suggesting ? Math.min(picked ?? 0, READ - 1) : editable ? picked ?? (unsentBrief ? 0 : READ) : READ;
  const reading = part === READ;
  const form: BriefData = suggesting ? { ...data, ...draft } : data;
  const proposal = suggesting ? draft : brief.proposal ?? {}, open = openChanges(data, proposal);
  const ai = editable && !brief.item ? brief.ai : undefined, aiBusy = ai?.status === 'queued' || ai?.status === 'running';
  const drafted = ai ? openChanges(data, ai.fields) : [], ready = ai ? aiUntouched(data, ai) : [], empty = aiEmpty(data);
  const angles = ai?.angles ?? [], wish = direction ?? ai?.direction ?? '';
  const missing = needed.filter(([key]) => !isFilled(data[key]));
  const step = briefStep(brief, user);
  const due = brief.item ? '' : dueText('ส่งดราฟต์', String(data.draft_due ?? ''));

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
  const chooseAngle = (angle: Angle) => { askAi(empty.length ? empty : aiFields, angleText(angle)); goPart(READ - 1); }; // the scenes are where the story shows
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
  function goPart(index: number) {
    setPicked(index);
    window.setTimeout(() => { const title = document.getElementById('brief-part'); title?.focus({ preventScroll: true }); title?.closest('.brief-main')?.scrollIntoView(); }); // once the part is drawn
  }
  function goTo(key: string) {
    setPicked(Math.max(0, parts.findIndex((entry) => entry.groups.some((group) => group.fields.some((field) => field.key === key)))));
    window.setTimeout(() => {
      const field = document.getElementById(`brief-${key}`) ?? document.querySelector<HTMLInputElement>('.content-platforms input'), fold = field?.closest('details');
      if (fold) fold.open = true;
      field?.focus();
    });
  }
  const send = (take: string[] = []) => ask({ title: 'ส่งบรีฟให้ KOL', confirmLabel: 'ส่งบรีฟ', description: `${brief.kol} จะเห็นบรีฟนี้ทุกส่วน รวมค่าใช้จ่าย หลังส่งแล้วยังแก้ได้ และ KOL จะเห็นที่แก้ทันที`,
    onConfirm: () => { for (const key of take) edit(key, proposal[key]!); setPicked(undefined); void run('send', {}, 'ส่งบรีฟให้ KOL แล้ว'); } });
  const accept = () => ask({ title: 'รับงานนี้', confirmLabel: 'รับงาน', description: `งาน "${brief.campaign}" จะเข้าปฏิทินของคุณวันที่ ${momentLabel(brief.post_at)} พร้อม Story Board จากบรีฟ`,
    onConfirm: () => { void run('reply', { accept: true }, 'รับงานแล้ว งานอยู่ในปฏิทิน'); } });
  const copy = (text: string, label: string) => navigator.clipboard.writeText(text).then(() => onDone(`คัดลอก${label}แล้ว`), () => setError('คัดลอกไม่ได้ ลองเลือกข้อความแล้วคัดลอกเอง'));
  const sendButton = <button type="button" className={open.length ? 'btn' : 'btn btn--primary'} disabled={busy} onClick={() => send()}><Send size={16} aria-hidden="true" />
    {brief.status === 'draft' ? `ส่งให้ ${brief.kol}` : open.length ? 'ส่งโดยไม่ใช้ที่เหลือ' : 'ส่งอีกครั้ง'}</button>;
  const drop = !editable || brief.item ? null : brief.status === 'draft'
    ? <button type="button" className="link-button" disabled={busy} onClick={() => ask({ title: 'ลบบรีฟนี้', confirmLabel: 'ลบบรีฟ', description: `ลบบรีฟ "${brief.campaign}" ถาวร กู้คืนไม่ได้`, onConfirm: () => void remove('ลบบรีฟแล้ว') })}>
      <Trash2 size={16} aria-hidden="true" />ลบบรีฟ</button>
    : <button type="button" className="link-button" disabled={busy} onClick={() => ask({ title: 'ยกเลิกบรีฟนี้', confirmLabel: 'ยกเลิกบรีฟ',
      description: `บรีฟ "${brief.campaign}" และข้อความทั้งหมดจะถูกลบถาวร กู้คืนไม่ได้ และ ${brief.kol} จะได้รับแจ้งว่าไม่ต้องทำต่อ`, onConfirm: () => void remove('ยกเลิกบรีฟแล้ว') })}>
      <Trash2 size={16} aria-hidden="true" />ยกเลิกบรีฟ</button>;

  const next = suggesting ? <><h2>แก้ช่องที่ต้องการ</h2><p>บรีฟจะเปลี่ยนเมื่อ {brief.manager} กดใช้</p>
      {!!open.length && <Proposed data={data} proposal={draft} keys={open} />}
      <div className="sv-form__field"><label htmlFor="brief-comment">ข้อความถึงผู้ดูแล</label>
        <textarea id="brief-comment" className="textarea" rows={3} maxLength={2000} placeholder="เช่น เหตุผลที่ขอแก้" value={comment} onChange={(event) => setComment(event.target.value)} /></div>
      {error && <p role="alert" className="content-error">{error}</p>}
      <div className="brief-next__actions" data-dock><button type="button" className="btn btn--primary" disabled={busy || (!open.length && !comment.trim())} onClick={async () => {
        if (await run('reply', { accept: false, comment, changes: Object.fromEntries(open.map((key) => [key, draft[key]])) }, 'ส่งให้ผู้ดูแลแล้ว')) discard();
      }}><Send size={16} aria-hidden="true" />{open.length ? `ส่งที่แก้ ${open.length} ช่อง` : 'ส่งให้ผู้ดูแล'}</button>
      <button type="button" className="btn" disabled={busy} onClick={() => leave(discard)}>ยกเลิกการแก้</button></div></>
    : brief.item ? <><h2>{step.text}</h2><p>งานนี้อยู่ในปฏิทินแล้ว ส่ง concept ดราฟต์ และหลักฐานการโพสต์ต่อที่นั่น</p>
      <Link className="btn btn--primary" to={itemPath(brief.item)}><CalendarDays size={16} aria-hidden="true" />เปิดงานในปฏิทิน</Link></>
    : brief.status === 'sent' ? mine ? <><h2>{step.text}</h2><p>รับแล้วงานจะเข้าปฏิทินของคุณพร้อม Story Board ถ้ามีอะไรไม่ตรง ขอให้แก้ได้ก่อนรับ</p>
      <div className="brief-next__actions" data-dock><button type="button" className="btn btn--primary" disabled={busy} onClick={accept}><Check size={16} aria-hidden="true" />รับงาน</button>
        <button type="button" className="btn" disabled={busy} onClick={() => { setError(''); setPicked(undefined); setProposing(true); }}>ขอให้แก้</button></div></>
      : <><h2>{step.text}</h2><p>ระหว่างนี้ยังแก้บรีฟได้ {brief.kol} จะเห็นที่แก้ทันที</p></>
    : !editable ? <><h2>{step.text}</h2><p>แก้เสร็จแล้วจะแจ้งที่กระดิ่ง</p>{!!open.length && <Proposed data={data} proposal={proposal} keys={open} />}</>
    : missing.length ? <><h2>กรอกอีก {missing.length} ช่องก็ส่งได้</h2><div className="brief-meter" aria-hidden="true"><i style={{ '--done': 1 - missing.length / needed.length } as CSSProperties} /></div>
      <ul className="brief-needs">{missing.map(([key, label]) => <li key={key}><button type="button" onClick={() => goTo(key)}>{label}<ArrowRight size={18} aria-hidden="true" /></button></li>)}</ul></>
    : <><h2>{brief.status === 'draft' ? 'ข้อมูลครบแล้ว ส่งได้เลย' : open.length ? `${brief.kol} เสนอแก้ ${open.length} ช่อง` : step.text}</h2>
      {brief.status === 'draft' && <p>{brief.kol} ยังไม่เห็นบรีฟนี้จนกว่าจะกดส่ง</p>}
      {!!open.length && <><Proposed data={data} proposal={proposal} keys={open} />
        <button type="button" className="btn btn--primary" disabled={busy} onClick={() => send(open)}><Check size={16} aria-hidden="true" />ใช้ทั้งหมดแล้วส่งอีกครั้ง</button></>}
      {(!reading || !!open.length || !unsentBrief) && sendButton}
      {!reading && brief.status === 'draft' && <button type="button" className="link-button" onClick={() => goPart(READ)}>ดูแบบที่ KOL เห็นก่อน</button>}</>;

  return <>
    <div className="brief-bar">{back}
      <p role="status">{saveError ? '' : dirty ? 'กำลังบันทึก…' : failure ? 'ขาดการเชื่อมต่อ กำลังลองใหม่' : `${editable ? 'บันทึกแล้ว · ' : ''}${brief.updated_by ?? brief.manager} แก้ล่าสุด ${formatDate(brief.updated_at)}`}</p></div>
    <header className="brief-head"><DayTile date={String(data.post_at ?? '')} /><div><h1>{typeof data.campaign === 'string' && data.campaign || 'ยังไม่ตั้งชื่อแคมเปญ'}</h1>
      <p>{!mine && `KOL ${brief.kol} · `}ผู้ดูแล {brief.manager}</p></div>
      <RoadLine at={briefStage(brief)} from={0} /></header>
    {saveError && <div className="content__failure"><Alert className="mb-0">ยังไม่ได้บันทึก: {saveError}</Alert><button type="button" className="btn" onClick={() => void flush()}>บันทึกอีกครั้ง</button></div>}
    {error && !suggesting && <Alert>{error}</Alert>}
    <div className="brief-layout" data-reading={reading || undefined}>
      <section className="brief-next" data-turn={suggesting ? 'me' : step.turn} aria-label="ขั้นต่อไป">{next}{due && !suggesting && <p className="brief-next__due">{due}</p>}{drop}</section>
      <div className="brief-main">
        {writing && <nav className="brief-steps" aria-label="ส่วนของบรีฟ">{[...parts, ...suggesting ? [] : [null]].map((entry, index) => {
          const fields = entry?.groups.flatMap((group) => group.fields.map((field) => field.key)) ?? [];
          const count = (keys: string[]) => fields.filter((key) => keys.includes(key)).length;
          const lacking = editable ? count(missing.map(([key]) => key)) : 0, changed = count(marked), asked = count(open), offered = count(drafted), done = entry ? filled(entry, form).done : 0;
          return <button key={entry?.title ?? 'read'} type="button" aria-current={part === index ? 'step' : undefined} data-marked={changed + asked > 0 || undefined} onClick={() => setPicked(index)}>
            <i aria-hidden="true">{index + 1}</i><span><b>{entry?.title ?? (unsentBrief ? 'ตรวจและส่ง' : 'อ่านทั้งหมด')}</b>
              <small>{!entry ? unsentBrief ? missing.length ? `ยังขาด ${missing.length} ช่อง` : 'พร้อมส่ง' : 'แบบที่ KOL เห็น' : changed ? 'เพิ่งมีการแก้' : asked ? `เสนอแก้ ${asked} ช่อง` : offered ? `AI ร่าง ${offered} ช่อง` : lacking ? `ขาด ${lacking} ช่อง` : done ? `กรอกแล้ว ${done} ช่อง` : 'ยังว่าง'}</small></span></button>;
        })}</nav>}
        {!!angles.length && !reading && <section className="brief-angles" aria-labelledby="brief-angles"><h2 id="brief-angles" tabIndex={-1}>เลือกมุมเล่าของคลิปนี้</h2>
          <p>เลือกแล้ว AI จะร่างทุกฉากให้เล่าเรื่องเดียวกัน ข้อความที่กรอกไว้แล้วจะไม่เปลี่ยน</p>
          <ol>{angles.map((angle) => <li key={angle.title}><h3>{angle.title}</h3><blockquote>{angle.hook}</blockquote>
            <dl><div><dt>คนดู</dt><dd>{angle.audience}</dd></div><div><dt>ถ่ายให้เห็น</dt><dd>{angle.proof}</dd></div><div><dt>ทำไมน่าจะได้ผล</dt><dd>{angle.why}</dd></div></dl>
            <button type="button" className="btn btn--primary" disabled={busy} aria-label={`ร่างบรีฟจากมุม ${angle.title}`} onClick={() => chooseAngle(angle)}>ร่างจากมุมนี้</button></li>)}</ol></section>}
        {reading ? <>{editable && <p id="brief-part" tabIndex={-1} className="brief-hint">{unsentBrief ? `${brief.kol} จะเห็นบรีฟแบบนี้` : `${brief.kol} เห็นบรีฟแบบนี้`}</p>}
          <BriefSheet data={data} marked={marked} writer={editable} onCopy={copy} /></>
          : <><h2 id="brief-part" tabIndex={-1} className="sr-only">{parts[part].title}</h2><p className="brief-hint">{suggesting ? 'แก้เฉพาะช่องที่อยากเปลี่ยน ช่องอื่นปล่อยไว้ได้เลย' : parts[part].hint}</p>
            <div className="brief-form">{parts[part].groups.map((group, index) => {
              const slot = index + 1, keys = group.fields.map((field) => field.key), done = keys.filter((key) => isFilled(form[key])).length;
              const body = <>{editable && part === 1 && !!brands.length && <ProductPicker slot={slot} brands={brands} brandName={String(data[`product_${slot}_brand`] ?? '')} productName={String(data[`product_${slot}_name`] ?? '')}
                  onPick={(fields) => { for (const [key, value] of Object.entries(fields)) edit(key, value); if (slot === 1 && !isFilled(data.main_product)) edit('main_product', fields.product_1_name); }} />}
                {group.fields.map((field) => <Field key={field.key} field={field} data={form} marked={marked.includes(field.key) || (suggesting && open.includes(field.key))}
                  must={editable && missing.some(([key]) => key === field.key)} onEdit={(value) => suggesting ? setDraft((before) => ({ ...before, [field.key]: value })) : edit(field.key, value)}>
                  {editable && open.includes(field.key) && <div className="brief-offer"><p><b>{brief.kol} เสนอ</b> {valueLabel(field, proposal[field.key])}</p>
                    <button type="button" className="btn" aria-label={`ใช้ค่าที่เสนอ: ${field.label}`} onClick={() => edit(field.key, proposal[field.key]!)}>ใช้ค่านี้</button></div>}
                  {ai && drafted.includes(field.key) ? <div className="brief-offer" data-ai><p><b>AI ร่าง</b> {ai.fields[field.key]}
                    {ai.checks[field.key] && <small>ตรวจก่อนใช้: ไม่พบ {ai.checks[field.key].map((entry) => `“${entry}”`).join(', ')} ในบรีฟหรือข้อมูลแบรนด์</small>}</p>
                    <button type="button" className="btn" aria-label={`ใช้ร่างของ AI: ${group.title} ${field.label}`} onClick={() => edit(field.key, ai.fields[field.key])}>ใช้ค่านี้</button></div>
                    : editable && !brief.item && aiFields.includes(field.key) && <button type="button" className="brief-ai-one" disabled={busy || aiBusy} aria-label={`ให้ AI ช่วยเขียน: ${group.title} ${field.label}`}
                      onClick={() => askOne(field.key)}>{aiBusy && ai?.asked.includes(field.key) ? 'AI กำลังร่าง' : isFilled(data[field.key]) ? 'ให้ AI ปรับข้อความ' : 'ให้ AI ช่วยเขียน'}</button>}
                </Field>)}</>;
              return group.more ? <Fold key={group.title} title={group.title} note={done ? `กรอกแล้ว ${done} ช่อง` : 'ไม่บังคับ'} open={keys.some((key) => isFilled(form[key]) || open.includes(key) || drafted.includes(key))}>{body}</Fold>
                : <section key={group.title}><h3>{group.title}</h3><div className="brief-fields">{body}</div></section>;
            })}</div></>}
        {writing && <div className="brief-turn">{part > 0 && <button type="button" className="btn" onClick={() => goPart(part - 1)}><ArrowLeft size={16} aria-hidden="true" />{parts[part - 1].title}</button>}
          {part < READ - 1 || (part === READ - 1 && !suggesting) ? <button type="button" className={suggesting ? 'btn' : 'btn btn--primary'} onClick={() => goPart(part + 1)}>ถัดไป: {parts[part + 1]?.title ?? (unsentBrief ? 'ตรวจและส่ง' : 'อ่านทั้งหมด')}<ArrowRight size={16} aria-hidden="true" /></button>
            : reading && unsentBrief && !missing.length && !open.length && sendButton}</div>}
      </div>
      <div className="brief-more">
        {editable && !brief.item && !reading && <BriefAi ai={ai} busy={busy} working={aiBusy} wish={wish} facts={aiFacts.filter(([key]) => !isFilled(data[key]))} empty={empty} drafted={drafted.length} ready={ready}
          doubtful={drafted.filter((key) => ai?.checks[key]).length} onWish={setDirection} onAngles={askAngles} onDraft={(fields) => askAi(fields)}
          onUse={() => { for (const key of ready) edit(key, ai!.fields[key]); }} onClose={() => void closeAi()} goTo={goTo} />}
        <BriefMessages brief={brief} username={user.username} busy={busy} onSend={(text) => run('messages', { text }, '')} />
      </div>
    </div>
    {askDialog}
  </>;
}
