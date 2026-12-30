import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Download, Link2, Plus, Send, Trash2 } from 'lucide-react';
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
import { aiBefore, aiEmpty, aiFacts, aiFields, aiOffered, aiWritten, angleText, briefStage, briefStep, datesClash, fieldLabel, filled, holdsBack, isFilled, kolText, momentLabel, needed, parts, secondProduct, slotOf, imageLabel, type Angle, type Brief, type BriefImage } from './brief';
import { BriefAi } from './BriefAi';
import { Field, Fold } from './BriefFields';
import { ImageField } from './BriefImages';
import { BriefMessages } from './BriefMessages';
import { BriefSheet } from './BriefSheet';
import { ChannelNote } from './ChannelNote';
import { savePdf } from './savePdf';
import { useBrief, useChannel } from './useBrief';

const unfounded = (words: string[]) => `ตรวจก่อนใช้: ไม่พบ ${words.map((word) => `“${word}”`).join(', ')} ในบรีฟหรือข้อมูลแบรนด์`;
const READ = parts.length, STORY = READ - 1; // READ is the step after the parts: the whole brief, to read once more

export function BriefDetail({ id, user, onBack, onDone }: { id: number; user: User; onBack: () => void; onDone: (text: string) => void }) {
  const { brief, data, problems, dirty, marked, failure, saveError, edit, flush, show } = useBrief(id);
  const channel = useChannel(brief, show);
  const [picked, setPicked] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState(false); // the PDF
  const [error, setError] = useState('');
  const [held, setHeld] = useState(false); // tried to go on with something still missing
  const [direction, setDirection] = useState<string>(); // what the manager wants from the AI; until typed, what the last request said
  const [angle, setAngle] = useState<string>(); // the story chosen here; until then, the one of the last request
  const [added, setAdded] = useState(false); // asked for a second product, before anything of it is filled in
  const [ask, askDialog] = useConfirm();
  const [brands, setBrands] = useState<BrandProfile[]>(); // without any, the product fields are typed by hand
  useEffect(() => { api<{ brands: BrandProfile[] }>('content/brands/').then((result) => setBrands(result.brands), () => setBrands([])); }, []);

  // A finished draft goes into the brief by itself. If that fails it is still offered field by field.
  const arrived = !!brief && !brief.item && brief.ai?.status === 'complete' && brief.ai.used === null && Object.keys(brief.ai.fields).length > 0;
  useEffect(() => {
    if (!arrived) return;
    void (async () => {
      if (await flush() === 'failed') return; // what was typed here meanwhile must reach the server first, or it would be written over
      try { show(await post<Brief>(`content/briefs/${id}/ai-draft/use/`)); }
      catch (reason) { setError(`ใส่ร่างของ AI ลงช่องไม่สำเร็จ กดใช้ทีละช่องได้: ${errorMessage(reason)}`); }
    })();
  }, [arrived, id, flush, show]);

  const back = <button type="button" className="link-button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />บรีฟทั้งหมด</button>;
  if (!brief) return failure ? <><Alert>เปิดบรีฟไม่สำเร็จ: {failure}</Alert>{back}</> : <Loading label="กำลังเปิดบรีฟ" />;
  const unsentBrief = brief.status === 'draft';
  // Writing goes part by part and ends with reading it all.
  const part = picked ?? (unsentBrief ? 0 : READ), reading = part === READ;
  const ai = !brief.item ? brief.ai : undefined, aiBusy = ai?.status === 'queued' || ai?.status === 'running';
  const drafted = ai ? aiOffered(data, ai) : [], written = ai ? aiWritten(data, ai) : [], doubtful = [...drafted, ...written].filter((key) => ai?.checks[key]), empty = aiEmpty(data);
  const angles = ai?.angles ?? [], wish = direction ?? ai?.direction ?? '', story = angle ?? ai?.angle ?? '';
  const unsaved = Object.keys(problems), onlyRefused = dirty && unsaved.length > 0;
  // A draft takes any link, so that it can be typed in peace; it only cannot be sent with this one.
  const badLink = !!brief.data.kol_url && !brief.kol_url && data.kol_url === brief.data.kol_url ? 'ลิงก์นี้ยังไม่ใช่หน้าโปรไฟล์ วางลิงก์เต็ม เช่น https://www.tiktok.com/@ชื่อ' : '';
  const missing = needed.filter(([key]) => !isFilled(data[key]));
  const clash = unsentBrief ? datesClash(data) : ''; // once sent, the server refuses them field by field
  const step = briefStep(brief, user), name = typeof data.campaign === 'string' && data.campaign || 'ยังไม่ตั้งชื่อแคมเปญ';
  const due = brief.item ? '' : dueText('ส่งดราฟต์', String(data.draft_due ?? ''));

  async function run(path: string, body: object, done: string) {
    setBusy(true);
    setError('');
    try {
      const saved = await flush();
      if (saved === 'failed') return false;
      if (path === 'ai-draft') await channel.wait(); // what it writes should already suit the channel
      if (saved === 'refused' && (path === 'send' || path === 'accept')) { setError('แก้ช่องที่ยังบันทึกไม่ได้ก่อน'); return false; }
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
  const askAi = (fields: string[], from = story) => { setDirection(wish); setAngle(from); return run('ai-draft', { fields, direction: wish, angle: from }, ''); };
  const askAngles = () => { setDirection(wish); setAngle(''); void run('ai-draft', { angles: true, direction: wish }, ''); };
  const undo = (keys: string[], all = false) => { for (const key of keys) edit(key, aiBefore(data, ai!, key, all)); };
  const chooseAngle = (chosen: Angle) => {
    // The stories fold away once one is taken, so the page would jump; the AI's box says what happens next.
    const draft = () => void askAi(empty.length ? empty : aiFields, angleText(chosen)).then(() => window.setTimeout(() => document.getElementById('brief-ai')?.scrollIntoView()));
    if (empty.length) draft();
    else ask({ title: 'เขียนใหม่ทุกช่อง', confirmLabel: 'เขียนใหม่', description: `ช่องที่ AI เขียนได้มีข้อความครบแล้ว ถ้าใช้มุมนี้ AI จะเขียนทับทั้ง ${aiFields.length} ช่อง ย้อนกลับได้หลังเขียนเสร็จ`, onConfirm: draft });
  };
  // A new request replaces the last answer, so the drafts nobody has used yet would be gone.
  const askOne = (key: string) => drafted.length ? ask({ title: 'ให้ AI เขียนช่องนี้ใหม่', confirmLabel: 'เขียนใหม่',
    description: `ร่างอีก ${drafted.length} ช่องที่ยังไม่ได้ใช้จะหายไป ถ้าอยากเก็บ ให้กดใช้ก่อน`, onConfirm: () => void askAi([key]) }) : void askAi([key]);
  async function closeAi() {
    setBusy(true);
    setError('');
    try { if (await flush() !== 'failed') show(await api<Brief>(`content/briefs/${id}/ai-draft/`, { method: 'DELETE' })); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  /** Every part can be read and written at any time; only the last step, where a draft is sent, waits for what is missing and goes there instead. */
  function mayOpen(index: number) {
    const lacking = unsentBrief && index === READ ? holdsBack(data) : [];
    setHeld(lacking.length > 0);
    if (lacking.length) goTo(lacking[0]);
    return !lacking.length;
  }
  function goPart(index: number) {
    if (!mayOpen(index)) return;
    setPicked(index);
    window.setTimeout(() => { const title = document.getElementById('brief-part'); title?.focus({ preventScroll: true }); title?.closest('.brief-main')?.scrollIntoView(); }); // once the part is drawn
  }
  function goTo(key: string) {
    const index = Math.max(0, parts.findIndex((entry) => entry.groups.some((group) => group.fields.some((field) => field.key === key))));
    setPicked(index);
    window.setTimeout(() => {
      const field = document.getElementById(`brief-${key}`) ?? document.querySelector<HTMLInputElement>('.content-platforms input'), fold = field?.closest('details');
      if (fold) fold.open = true;
      field?.focus();
    });
  }
  const src = (image: BriefImage) => `/api/content/briefs/${id}/images/${image.id}/`;
  const secondImages = brief.images.filter((image) => image.slot === 'product_2');
  const hasSecond = added || secondProduct.some((key) => isFilled(data[key])) || secondImages.length > 0;
  const addSecond = () => { setAdded(true); window.setTimeout(() => document.getElementById(brands?.length ? 'pick-brand-2' : 'brief-product_2_brand')?.focus()); };
  function dropSecond() {
    const clear = async () => {
      for (const key of secondProduct) if (isFilled(data[key])) edit(key, '');
      setAdded(false);
      try { for (const image of secondImages) show(await api<Brief>(`content/briefs/${id}/images/${image.id}/`, { method: 'DELETE' })); }
      catch (reason) { setError(`ลบภาพของสินค้าที่ 2 ไม่สำเร็จ: ${errorMessage(reason)}`); }
    };
    if (secondImages.length || secondProduct.some((key) => isFilled(data[key]))) ask({ title: 'เอาสินค้าที่ 2 ออก', confirmLabel: 'เอาออก', description: `ข้อมูล${secondImages.length ? 'และภาพ' : ''}ของสินค้าที่ 2 ในบรีฟนี้จะถูกล้าง สินค้าใน Our Brand ไม่เปลี่ยน`, onConfirm: () => void clear() });
    else void clear();
  }
  const send = () => ask({ title: 'บันทึกว่าส่งบรีฟแล้ว', confirmLabel: 'ส่งแล้ว', description: `ระบบไม่ได้ส่งให้ ${brief.kol} เอง ส่งทาง LINE หรือแชตก่อน แล้วค่อยบันทึกที่นี่ หลังบันทึกยังแก้บรีฟได้${doubtful.length ? ` ยังมี ${doubtful.length} ช่องที่ AI เขียนและควรตรวจก่อนส่ง: ${doubtful.map(fieldLabel).join(', ')}` : ''}`,
    onConfirm: () => { setPicked(undefined); void run('send', {}, 'บันทึกว่าส่งบรีฟแล้ว'); } });
  const accept = () => ask({ title: 'KOL รับงานแล้ว', confirmLabel: 'บันทึกว่ารับงาน', description: `งาน "${brief.campaign}" จะเข้าปฏิทินของ ${brief.manager} วันที่ ${momentLabel(brief.post_at)} พร้อม Story Board จากบรีฟ หลังจากนี้ยกเลิกบรีฟไม่ได้`,
    onConfirm: () => { void run('accept', {}, 'บันทึกแล้ว งานอยู่ในปฏิทิน'); } });
  async function download() {
    setMaking(true); setError('');
    try {
      await savePdf(name, brief!.kol, data, brief!.images, src);
      onDone('ดาวน์โหลด PDF แล้ว');
    } catch (reason) { console.error(reason); setError('ทำไฟล์ PDF ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); }
    finally { setMaking(false); }
  }
  const askPdf = () => doubtful.length ? ask({ title: 'ดาวน์โหลด PDF', confirmLabel: 'ดาวน์โหลด', description: `ยังมี ${doubtful.length} ช่องที่ AI เขียนและควรตรวจก่อนส่งต่อ: ${doubtful.map(fieldLabel).join(', ')}`,
    onConfirm: () => void download() }) : void download();
  const pdf = <button type="button" className="btn" disabled={making} onClick={askPdf}><Download size={16} aria-hidden="true" />{making ? 'กำลังทำไฟล์…' : 'ดาวน์โหลด PDF'}</button>;
  const copy = (text: string, label: string) => navigator.clipboard.writeText(text).then(() => onDone(`คัดลอก${label}แล้ว`), () => setError('คัดลอกไม่ได้ ลองเลือกข้อความแล้วคัดลอกเอง'));
  // LINE opens an address with this ending in the phone's own browser, where the PDF can be saved.
  const kolLink = brief.share_key && `${window.location.origin}/brief/${brief.share_key}?openExternalBrowser=1`;
  async function setLink(on: boolean) {
    setBusy(true); setError('');
    try {
      if (on && await flush() === 'failed') return;
      const next = await post<Brief>(`content/briefs/${id}/share/`, { on });
      show(next);
      onDone(on ? 'เปิดลิงก์แล้ว กด "คัดลอกลิงก์ KOL" แล้วส่งได้เลย' : 'ปิดลิงก์แล้ว ลิงก์เดิมเปิดไม่ได้อีก');
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const askLink = () => ask({ title: 'เปิดลิงก์ให้ KOL อ่าน', confirmLabel: 'เปิดลิงก์', description: `ใครมีลิงก์นี้ก็อ่านบรีฟได้โดยไม่ต้องล็อกอิน แต่แก้ไม่ได้ และไม่เห็นบัดเจทกับ Credit term ถ้าทีมแก้บรีฟ ลิงก์จะแสดงข้อมูลใหม่ทันที${doubtful.length ? ` ยังมี ${doubtful.length} ช่องที่ AI เขียนและควรตรวจก่อนส่งต่อ: ${doubtful.map(fieldLabel).join(', ')}` : ''}`,
    onConfirm: () => void setLink(true) });
  const dropLink = () => ask({ title: 'ปิดลิงก์ของ KOL', confirmLabel: 'ปิดลิงก์', description: 'คนที่มีลิงก์นี้จะเปิดอ่านไม่ได้อีก ถ้าเปิดใหม่จะได้ลิงก์ใหม่ ต้องส่งให้ KOL อีกครั้ง', onConfirm: () => void setLink(false) });
  const linkButton = <button type="button" className="btn" disabled={busy} onClick={() => kolLink ? void copy(kolLink, 'ลิงก์') : askLink()}><Link2 size={16} aria-hidden="true" />{kolLink ? 'คัดลอกลิงก์ KOL' : 'สร้างลิงก์ให้ KOL'}</button>;
  const sendButton = <button type="button" className="btn btn--primary" disabled={busy} onClick={send}><Send size={16} aria-hidden="true" />บันทึกว่าส่งแล้ว</button>;
  const drop = brief.item ? null : brief.status === 'draft'
    ? <button type="button" className="link-button" disabled={busy} onClick={() => ask({ title: 'ลบบรีฟนี้', confirmLabel: 'ลบบรีฟ', description: `ลบบรีฟ "${brief.campaign}" ถาวร กู้คืนไม่ได้`, onConfirm: () => void remove('ลบบรีฟแล้ว') })}>
      <Trash2 size={16} aria-hidden="true" />ลบบรีฟ</button>
    : <button type="button" className="link-button" disabled={busy} onClick={() => ask({ title: 'ยกเลิกบรีฟนี้', confirmLabel: 'ยกเลิกบรีฟ',
      description: `บรีฟ "${brief.campaign}" และข้อความทั้งหมดจะถูกลบถาวร กู้คืนไม่ได้ ระบบไม่ได้แจ้ง ${brief.kol} ให้ คุณต้องบอกเอง`, onConfirm: () => void remove('ยกเลิกบรีฟแล้ว') })}>
      <Trash2 size={16} aria-hidden="true" />ยกเลิกบรีฟ</button>;

  const next = brief.item ? <><h2>{step.text}</h2><p>งานนี้อยู่ในปฏิทินแล้ว ส่ง concept ดราฟต์ และหลักฐานการโพสต์ต่อที่นั่น</p>
      <Link className="btn btn--primary" to={itemPath(brief.item)}><CalendarDays size={16} aria-hidden="true" />เปิดงานในปฏิทิน</Link></>
    : brief.status === 'sent' ? <><h2>{step.text}</h2><p>เมื่อ KOL ตกลงแล้ว บันทึกที่นี่ งานจะเข้าปฏิทินพร้อม Story Board ถ้า KOL ขอแก้ แก้ในบรีฟได้เลย</p>
      <div className="brief-next__actions" data-dock><button type="button" className="btn btn--primary" disabled={busy} onClick={accept}><Check size={16} aria-hidden="true" />KOL รับงานแล้ว</button></div></>
    : missing.length ? <><h2>กรอกอีก {missing.length} ช่องก็ส่งได้</h2><div className="brief-meter" aria-hidden="true"><i style={{ '--done': 1 - missing.length / needed.length } as CSSProperties} /></div>
      <ul className="brief-needs">{missing.map(([key, label]) => <li key={key}><button type="button" onClick={() => goTo(key)}>{label}<ArrowRight size={18} aria-hidden="true" /></button></li>)}</ul></>
    : clash ? <><h2>แก้วันก่อนส่งให้ KOL</h2><p>{clash}</p>
      <button type="button" className="btn btn--primary" onClick={() => goTo('draft_due')}>แก้วันนัดส่งดราฟต์</button></>
    : <><h2>ข้อมูลครบแล้ว ส่งให้ KOL ได้เลย</h2><p>ส่งลิงก์หรือไฟล์ PDF ให้ {brief.kol} ทาง LINE หรือแชต แล้วบันทึกที่นี่</p>
      {sendButton}{!reading && <button type="button" className="link-button" onClick={() => goPart(READ)}>ตรวจทั้งฉบับก่อน</button>}</>;

  const aiBox = !brief.item && <BriefAi key="ai" ai={ai} busy={busy} working={aiBusy} ready={isFilled(data.main_product) || isFilled(data.product_1_name)} wish={wish} story={story.split('\n')[0]} onDropStory={() => setAngle('')}
    channel={channel.busy ? 'reading' : brief.channel?.watching ? 'watching' : brief.channel?.status === 'ready' || brief.channel?.style ? brief.kol : ''} facts={aiFacts.filter(([key]) => !isFilled(data[key]))} empty={empty} offered={drafted.length} written={written.length} doubtful={doubtful.map(fieldLabel)}
    onWish={setDirection} onAngles={askAngles} onDraft={(fields) => void askAi(fields)} onRead={part === STORY ? undefined : () => goPart(STORY)}
    onUndo={() => undo(written, true)} onClose={() => void closeAi()} pdf={pdf} goTo={goTo}>
    {!!angles.length && <div className="brief-angles"><h3>เลือกมุมเล่าของคลิปนี้</h3>
      <p>{empty.length ? 'เลือกแล้ว AI จะเขียนลงช่องที่ว่างให้เลย ข้อความที่กรอกไว้แล้วจะไม่เปลี่ยน' : 'ช่องที่ AI เขียนได้มีข้อความครบแล้ว ถ้าเลือก AI จะเขียนใหม่ทุกช่อง'}</p>
      <ol>{angles.map((entry, index) => <li key={entry.title}><h4>{entry.title}</h4><blockquote>{entry.hook}</blockquote>
        <dl><div><dt>คนดู</dt><dd>{entry.audience}</dd></div><div><dt>ถ่ายให้เห็น</dt><dd>{entry.proof}</dd></div><div><dt>ทำไมน่าจะได้ผล</dt><dd>{entry.why}</dd></div>{entry.fit && <div><dt>เข้ากับช่องนี้ตรงไหน</dt><dd>{entry.fit}</dd></div>}</dl>
        {!!ai?.angle_checks?.[index]?.length && <small>{unfounded(ai.angle_checks[index])}</small>}
        <button type="button" className="btn btn--primary" disabled={busy} aria-label={`ร่างบรีฟจากมุม ${entry.title}`} onClick={() => chooseAngle(entry)}>ร่างจากมุมนี้</button></li>)}</ol></div>}
  </BriefAi>;

  return <>
    <div className="brief-bar">{back}
      <p role="status">{saveError ? '' : onlyRefused ? `ยังไม่ได้บันทึก: ${unsaved.map(fieldLabel).join(', ')}` : dirty ? 'กำลังบันทึก…' : failure ? 'ขาดการเชื่อมต่อ กำลังลองใหม่' : `บันทึกแล้ว · ${brief.updated_by ?? brief.manager} แก้ล่าสุด ${formatDate(brief.updated_at)}`}</p>
      <div className="brief-bar__do">{linkButton}{pdf}</div></div>
    {kolLink && <p className="brief-linked"><span>ลิงก์ของ KOL เปิดอยู่ ใครมีลิงก์ก็อ่านได้</span><a className="link-button" href={kolLink} target="_blank" rel="noreferrer noopener">เปิดดู</a>
      <button type="button" className="link-button" disabled={busy} onClick={dropLink}>ปิดลิงก์</button></p>}
    <header className="brief-head"><DayTile date={String(data.post_at ?? '')} /><div><h1>{name}</h1>
      <p>KOL {brief.kol_url ? <a href={brief.kol_url} target="_blank" rel="noreferrer noopener">{brief.kol}</a> : brief.kol} · ผู้ดูแล {brief.manager}</p></div>
      <RoadLine at={briefStage(brief)} from={0} /></header>
    {saveError && <div className="content__failure"><Alert className="mb-0">ยังไม่ได้บันทึก: {saveError}</Alert><button type="button" className="btn" onClick={() => void flush()}>บันทึกอีกครั้ง</button></div>}
    {error && <Alert>{error}</Alert>}
    <div className="brief-layout" data-reading={reading || undefined}>
      <section className="brief-next" data-turn={step.turn} aria-label="ขั้นต่อไป">{next}{due && <p className="brief-next__due">{due}</p>}{drop}</section>
      <div className="brief-main">
        <nav className="brief-steps" aria-label="ส่วนของบรีฟ">{[...parts, null].map((entry, index) => {
          const fields = entry?.groups.flatMap((group) => group.fields.map((field) => field.key)) ?? [];
          const count = (keys: string[]) => fields.filter((key) => keys.includes(key)).length;
          const lacking = count(missing.map(([key]) => key)), changed = count(marked), offered = count(drafted), done = entry ? filled(entry, data).done : 0;
          return <button key={entry?.title ?? 'read'} type="button" aria-current={part === index ? 'step' : undefined} data-marked={changed > 0 || undefined} onClick={() => { if (mayOpen(index)) setPicked(index); }}>
            <i aria-hidden="true">{index + 1}</i><span><b>{entry?.title ?? (unsentBrief ? 'ตรวจและส่ง' : 'อ่านทั้งหมด')}</b>
              <small>{!entry ? unsentBrief ? missing.length ? `ยังขาด ${missing.length} ช่อง` : clash ? 'แก้วันก่อน' : 'พร้อมส่ง' : 'ทั้งฉบับ' : changed ? 'เพิ่งมีการแก้' : offered ? `AI ร่าง ${offered} ช่อง` : lacking ? `ขาด ${lacking} ช่อง` : done ? `กรอกแล้ว ${done} ช่อง` : 'ยังว่าง'}</small></span></button>;
        })}</nav>
        {reading ? <><p id="brief-part" tabIndex={-1} className="brief-hint">กวาดตาดูภาพรวม แล้วกดบรรทัดที่อยากอ่านละเอียด</p>
          <div className="brief-share"><button type="button" className="btn" onClick={() => void copy(kolText(name, brief.kol, data, brief.images), 'บรีฟทั้งฉบับ')}><Copy size={16} aria-hidden="true" />คัดลอกทั้งฉบับ</button>
            <p>สำหรับส่งให้ KOL ไม่มีบัดเจทและ Credit term{!!doubtful.length && <b>ยังมี {doubtful.length} ช่องที่ AI เขียนและควรตรวจก่อนส่ง: {doubtful.map(fieldLabel).join(', ')}</b>}</p></div>
          <BriefSheet data={data} images={brief.images} src={src} marked={marked} onCopy={copy} /></>
          : <><h2 id="brief-part" tabIndex={-1} className="sr-only">{parts[part].title}</h2><p className="brief-hint">{parts[part].hint}</p>
            <div className="brief-form">{!parts[part].groups.some((group) => group.ai) && aiBox}{parts[part].groups.filter((group) => !group.second || hasSecond).map((group) => {
              const slot = group.product ?? 0, keys = group.fields.map((field) => field.key), done = keys.filter((key) => isFilled(data[key])).length;
              const imageSlot = slot ? `product_${slot}` : part === STORY ? slotOf(keys) : '', pictures = brief.images.filter((image) => image.slot === imageSlot).length;
              const body = <>{!!slot && !!brands?.length && <ProductPicker slot={slot} brands={brands} brandName={String(data[`product_${slot}_brand`] ?? '')} productName={String(data[`product_${slot}_name`] ?? '')}
                  onPick={(fields) => { for (const [key, value] of Object.entries(fields)) edit(key, value); 
                    if (slot === 1 && (!isFilled(data.main_product) || data.main_product === data.product_1_name)) edit('main_product', fields.product_1_name); }} />}
                {group.fields.map((field) => <Field key={field.key} field={field} data={data} marked={marked.includes(field.key)}
                  must={!missing.some(([key]) => key === field.key) ? '' : held ? 'กรอกก่อน' : 'ต้องมี'}
                  problem={problems[field.key] ? `ยังไม่ได้บันทึก: ${problems[field.key]}` : field.key === 'kol_url' ? badLink : field.key === 'draft_due' ? clash : ''} onEdit={(value) => edit(field.key, value)}>
                  {ai && drafted.includes(field.key) ? <div className="brief-offer" data-ai><p><b>AI ร่าง</b> {ai.fields[field.key]}
                    {ai.checks[field.key] && <small>{unfounded(ai.checks[field.key])}</small>}</p>
                    <button type="button" className="btn" aria-label={`ใช้ร่างของ AI: ${group.title} ${field.label}`} onClick={() => edit(field.key, ai.fields[field.key])}>ใช้ค่านี้</button></div>
                    : ai && written.includes(field.key) ? <p className="brief-wrote"><span>AI เขียนให้</span><button type="button" className="brief-ai-one" aria-label={`ย้อนกลับ: ${group.title} ${field.label}`} onClick={() => undo([field.key])}>ย้อนกลับ</button>
                      <button type="button" className="brief-ai-one" disabled={busy || aiBusy} aria-label={`ให้ AI เขียนใหม่: ${group.title} ${field.label}`} onClick={() => askOne(field.key)}>{aiBusy && ai.asked.includes(field.key) ? 'AI กำลังเขียนใหม่' : 'ให้ AI เขียนใหม่'}</button>
                      {ai.checks[field.key] && <small>{unfounded(ai.checks[field.key])}</small>}</p>
                    : !brief.item && aiFields.includes(field.key) && <button type="button" className="brief-ai-one" disabled={busy || aiBusy} aria-label={`ให้ AI ช่วยเขียน: ${group.title} ${field.label}`}
                      onClick={() => askOne(field.key)}>{aiBusy && ai?.asked.includes(field.key) ? 'AI กำลังร่าง' : isFilled(data[field.key]) ? 'ให้ AI ปรับข้อความ' : 'ให้ AI ช่วยเขียน'}</button>}
                </Field>)}
                {imageSlot && <ImageField brief={brief} slot={imageSlot} label={imageLabel(imageSlot)} of={group.title} src={src} show={show} />}
                {keys.includes('kol_url') && !brief.item && !!brief.kol_url && data.kol_url === brief.data.kol_url && <ChannelNote key={brief.kol_url} kol={brief.kol} channel={brief.channel} busy={channel.busy} failure={channel.failure}
                  onRead={channel.read} onWatch={channel.watch} onStyle={channel.write} />}</>;
              const open = group.quiet ? keys.some((key) => problems[key]) || (!slot && brands?.length === 0) : pictures > 0 || keys.some((key) => isFilled(data[key]) || drafted.includes(key));
              return <Fragment key={group.title}>{group.more ? <Fold title={group.title} note={[done && `กรอกแล้ว ${done} ช่อง`, pictures && `${pictures} ภาพ`].filter(Boolean).join(' · ') || 'ไม่บังคับ'} open={open}>{body}</Fold>
                : <section><h3>{group.title}{group.second && <button type="button" className="link-button" onClick={dropSecond}><Trash2 size={16} aria-hidden="true" />เอาออก</button>}
                  {slot === 1 && !hasSecond && <button type="button" className="btn brief-add" onClick={addSecond}><Plus size={16} aria-hidden="true" />เพิ่มสินค้า</button>}</h3><div className="brief-fields" data-across={group.across}>{body}</div></section>}{group.ai && aiBox}</Fragment>;
            })}</div></>}
        <div className="brief-turn">{part > 0 && <button type="button" className="btn" onClick={() => goPart(part - 1)}><ArrowLeft size={16} aria-hidden="true" />{parts[part - 1].title}</button>}
          {part < READ ? <button type="button" className="btn btn--primary" onClick={() => goPart(part + 1)}>ถัดไป: {parts[part + 1]?.title ?? (unsentBrief ? 'ตรวจและส่ง' : 'อ่านทั้งหมด')}<ArrowRight size={16} aria-hidden="true" /></button>
            : unsentBrief && !missing.length && !clash && sendButton}</div>
      </div>
      <div className="brief-more">
        <BriefMessages brief={brief} username={user.username} busy={busy} onSend={(text) => run('messages', { text }, '')} />
      </div>
    </div>
    {askDialog}
  </>;
}
