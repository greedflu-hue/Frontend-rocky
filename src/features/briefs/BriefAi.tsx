import type { ReactNode } from 'react';
import { ArrowRight, Download, Sparkles } from 'lucide-react';
import type { AiDraft } from './brief';

/** The AI's side of the form: say what the clip should be, get three stories or straight drafts, and undo what does not fit. */
export function BriefAi({ ai, busy, working, ready, wish, story, channel, facts, empty, offered, written, doubtful, onWish, onAngles, onDraft, onUndo, onClose, onDropStory, onRead, onPdf, goTo, children }: {
  /** `ready`: there is a product to write about. `channel`: the KOL whose channel the AI knows, or 'reading' or 'watching' while it looks at the posts or the clips. `onRead`: opens the scenes, unless they are on this page. `children`: the stories to choose from. */
  ai?: AiDraft | null; busy: boolean; working: boolean; ready: boolean; wish: string; story: string; channel: string; facts: readonly (readonly [string, string])[]; empty: string[]; offered: number; written: number; doubtful: string[];
  onWish: (text: string) => void; onAngles: () => void; onDraft: (fields: string[]) => void; onUndo: () => void; onClose: () => void; onDropStory: () => void; onRead?: () => void; onPdf: () => void; goTo: (key: string) => void; children?: ReactNode;
}) {
  const missing = (title: string) => !!ai?.missing.length && <details className="brief-tips"><summary>{title}อีก {ai.missing.length} เรื่อง</summary><ul className="brief-missing">{ai.missing.map((entry) => <li key={entry}>{entry}</li>)}</ul></details>;
  const done = ai?.status === 'complete' && !ai.angles.length; // the fields are written, so the wish has done its work
  const close = (label: string) => <button type="button" className="btn" disabled={busy} onClick={onClose}>{label}</button>;
  const drop = <button type="button" className="brief-link" onClick={onDropStory}>ไม่ใช้มุมนี้</button>;
  // Once it has written, the box only sums up: what matters from here on is the form itself.
  return <section id="brief-ai" className="brief-ai" data-done={done || undefined} aria-labelledby="brief-ai-title"><h3 id="brief-ai-title"><Sparkles size={20} aria-hidden="true" />{done && written ? `AI เขียนให้แล้ว ${written} ช่อง` : 'ให้ AI ช่วยร่าง'}</h3><div className="brief-ai__say" aria-live="polite">
    {story && !working && !done && <p>เล่าตามมุม <b>{story}</b> {drop}</p>}
    {!working && ready && !done && <div className="sv-form__field"><label htmlFor="brief-wish">อยากให้คลิปเล่าแบบไหน (ไม่บังคับ)</label>
      <textarea id="brief-wish" className="textarea" rows={2} maxLength={1000} placeholder="เช่น คนแต่งตาไม่เก่งที่ต้องรีบไปทำงาน ให้ตลกนิดหน่อย" value={wish} onChange={(event) => onWish(event.target.value)} /></div>}
    {!ai && !ready ? <p>เลือกสินค้าก่อน แล้ว AI จะช่วยคิดมุมเล่าและร่าง Story Board แคปชัน และแฮชแท็กให้ <button type="button" className="brief-link" onClick={() => { const picker = document.getElementById('pick-brand-1'); if (picker) picker.focus(); else goTo('main_product'); }}>ไปเลือกสินค้า</button></p>
      : !ai ? <><p>AI เสนอมุมเล่า 3 แบบจากข้อมูลสินค้า{channel === 'watching' ? ' คลิปที่ขายดีในระบบ และคลิปของ KOL ที่กำลังดูอยู่' : channel && channel !== 'reading' ? ` คลิปที่ขายดีในระบบ และเรื่องที่ช่องของ ${channel} ถนัด` : 'และคลิปที่ขายดีในระบบ'} เลือกหนึ่งแบบ แล้ว AI จะร่างลงช่องให้
      {!!facts.length && <> ร่างจะตรงขึ้นถ้ากรอก {facts.map(([key, label], index) => <span key={key}>{index > 0 && ', '}<button type="button" className="brief-link" onClick={() => goTo(key)}>{label}</button></span>)} ก่อน</>}</p>
      {busy && channel === 'reading' && <p>รอดูช่องของ KOL ให้เสร็จก่อน แล้ว AI จะเริ่มคิดเอง</p>}
      <div className="brief-ai__do"><button type="button" className="btn btn--primary" disabled={busy} onClick={onAngles}>เสนอมุมเล่า 3 แบบ</button>
      {empty.length ? <button type="button" className="link-button" disabled={busy} onClick={() => onDraft(empty)}>ข้ามไปเขียนช่องที่ว่าง {empty.length} ช่อง</button>
        : <p>ช่องที่ AI ช่วยได้กรอกครบแล้ว ถ้าอยากปรับ กดใต้ช่องนั้น</p>}</div></>
      : working ? <><p>{ai.asked.length ? `AI กำลังร่าง ${ai.asked.length} ช่อง` : 'AI กำลังคิดมุมเล่า'}{channel === 'watching' ? ' หลังดูคลิปของ KOL เสร็จ รวมแล้วราว 2-3 นาที' : ' ปกติไม่เกิน 1 นาที'} {ai.asked.length ? 'เสร็จแล้วจะลงช่องให้เลย ระหว่างนี้กรอกช่องอื่นต่อได้ ช่องที่คุณพิมพ์จะไม่ถูกทับ' : 'ระหว่างนี้กรอกช่องอื่นต่อได้'}</p><div className="brief-ai__do">{close('ยกเลิก')}</div></>
      : ai.status === 'failed' ? <><p>{ai.message}</p><div className="brief-ai__do"><button type="button" className="btn" disabled={busy} onClick={() => ai.asked.length ? onDraft(ai.asked) : onAngles()}>ลองใหม่</button>{close('กรอกเอง')}</div></>
      : ai.angles.length ? <>{children}{missing('มุมเล่าจะดีขึ้นถ้าเติม')}
        <div className="brief-ai__do"><button type="button" className="btn" disabled={busy} onClick={onAngles}>คิดมุมใหม่</button>{close('ปิด')}</div></>
      : <><p>{written ? <>อ่านทวนก่อนส่ง{!!doubtful.length && <> โดยเฉพาะ <b>{doubtful.join(', ')}</b></>}</> : 'เรียบร้อยแล้ว'}{story && <> · มุม “{story}” {drop}</>}</p>
        {!!offered && <p>อีก {offered} ช่องมีข้อความของคนอยู่ จึงไม่ได้เขียนทับ ดูร่างได้ใต้ช่องนั้น</p>}
        {!written && !!doubtful.length && <p>ควรตรวจก่อนใช้: {doubtful.join(', ')}</p>}{missing('ร่างจะดีขึ้นถ้าเติม')}
        <div className="brief-ai__do">{!!written && onRead && <button type="button" className="btn btn--primary" onClick={onRead}>ดู Story Board<ArrowRight size={16} aria-hidden="true" /></button>}{!!written && <button type="button" className="btn" onClick={onPdf}><Download size={16} aria-hidden="true" />ส่งออก PDF</button>}
          {!!written && <button type="button" className="brief-link" disabled={busy} onClick={onUndo}>ย้อนกลับทั้งหมด</button>}<button type="button" className="brief-link" disabled={busy} onClick={onClose}>ปิดกล่องนี้</button></div></>}
  </div></section>;
}
