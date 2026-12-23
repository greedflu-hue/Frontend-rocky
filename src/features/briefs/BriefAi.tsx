import type { AiDraft } from './brief';

/** The AI's side of the form: say what the clip should be, get three stories or straight drafts, then pick. */
export function BriefAi({ ai, busy, working, wish, facts, empty, drafted, ready, doubtful, onWish, onAngles, onDraft, onUse, onClose, goTo }: {
  ai?: AiDraft | null; busy: boolean; working: boolean; wish: string; facts: readonly (readonly [string, string])[]; empty: string[]; drafted: number; ready: string[]; doubtful: number;
  onWish: (text: string) => void; onAngles: () => void; onDraft: (fields: string[]) => void; onUse: () => void; onClose: () => void; goTo: (key: string) => void;
}) {
  const missing = (title: string) => !!ai?.missing.length && <div><p>{title}</p><ul className="brief-missing">{ai.missing.map((entry) => <li key={entry}>{entry}</li>)}</ul></div>;
  const close = (label: string) => <button type="button" className="btn" disabled={busy} onClick={onClose}>{label}</button>;
  return <section aria-live="polite"><h2>ให้ AI ช่วยร่าง</h2>
    {!working && <div className="sv-form__field"><label htmlFor="brief-wish">อยากให้คลิปเล่าแบบไหน (ไม่บังคับ)</label>
      <textarea id="brief-wish" className="textarea" rows={3} maxLength={1000} placeholder="เช่น คนแต่งตาไม่เก่งที่ต้องรีบไปทำงาน ให้ตลกนิดหน่อย" value={wish} onChange={(event) => onWish(event.target.value)} /></div>}
    {!ai ? <><p>AI เสนอมุมเล่า 3 แบบจากข้อมูลสินค้าและคลิปที่ขายดีในระบบ ให้เลือกก่อนร่าง</p>
      {!!facts.length && <p>ร่างจะตรงขึ้นถ้ากรอก {facts.map(([key, label], index) => <span key={key}>{index > 0 && ', '}<button type="button" className="brief-link" onClick={() => goTo(key)}>{label}</button></span>)} ก่อน</p>}
      <button type="button" className="btn" disabled={busy} onClick={onAngles}>เสนอมุมเล่า 3 แบบ</button>
      {empty.length ? <button type="button" className="link-button" disabled={busy} onClick={() => onDraft(empty)}>ข้ามไปร่างช่องที่ว่าง {empty.length} ช่อง</button>
        : <p>ช่องที่ AI ช่วยได้กรอกครบแล้ว ถ้าอยากปรับ กดใต้ช่องนั้น</p>}</>
      : working ? <><p>{ai.asked.length ? `AI กำลังร่าง ${ai.asked.length} ช่อง` : 'AI กำลังคิดมุมเล่า'} ปกติไม่เกิน 1 นาที ระหว่างนี้กรอกช่องอื่นต่อได้</p>{close('ยกเลิก')}</>
      : ai.status === 'failed' ? <><p>{ai.message}</p><button type="button" className="btn" disabled={busy} onClick={() => ai.asked.length ? onDraft(ai.asked) : onAngles()}>ลองใหม่</button>{close('กรอกเอง')}</>
      : ai.angles.length ? <><p>มีมุมเล่าให้เลือก {ai.angles.length} แบบ อยู่เหนือช่องกรอก</p>
        <button type="button" className="btn btn--primary" onClick={() => { const title = document.getElementById('brief-angles'); title?.scrollIntoView(); title?.focus({ preventScroll: true }); }}>ดูมุมเล่า</button>
        <button type="button" className="btn" disabled={busy} onClick={onAngles}>คิดมุมใหม่</button>{missing('มุมเล่าจะดีขึ้นถ้าเติม')}{close('ปิด')}</>
      : <><p>{drafted ? `ร่างแล้ว ${drafted} ช่อง อ่านใต้แต่ละช่องก่อนใช้` : 'ใช้ร่างครบแล้ว'}</p>{missing('ร่างจะดีขึ้นถ้าเติม')}
        {!!ready.length && <button type="button" className="btn btn--primary" disabled={busy} onClick={onUse}>ใช้ทั้ง {ready.length} ช่อง</button>}
        {!!doubtful && <p>มี {doubtful} ช่องที่ต้องตรวจก่อน กดใช้ทีละช่องใต้ช่องนั้น</p>}{close(drafted ? 'ไม่ใช้ร่างที่เหลือ' : 'ปิด')}</>}
  </section>;
}
