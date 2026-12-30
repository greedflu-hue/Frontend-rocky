import { useState } from 'react';
import { styleLines, type Channel } from './brief';

const example = 'ตัวตนของช่อง: ช่องตลกที่เล่นมุกกับเพื่อน\nเรื่องที่ถนัด: ท้าคนดู เล่นมุกหน้าตาย\nเรื่องที่ไม่ถนัด: กินโชว์ อธิบายส่วนผสม\nวิธีพูด: เร็ว กันเอง';

/** What the AI knows of the KOL: what the channel is about and how they come across on camera, which the team can correct, and what people watch there. */
export function ChannelNote({ kol, channel, busy, failure, onRead, onWatch, onStyle }: {
  kol: string; channel?: Channel | null; busy: boolean; failure: string; onRead: () => void; onWatch: () => void; onStyle: (text: string) => Promise<boolean>;
}) {
  const [writing, setWriting] = useState<string>();
  const [saving, setSaving] = useState(false);
  const save = async () => { setSaving(true); if (await onStyle(writing ?? '')) setWriting(undefined); setSaving(false); };
  const again = <button type="button" className="brief-link" onClick={onRead}>{channel?.status === 'ready' ? 'อ่านโพสต์ใหม่' : 'ลองอ่านอีกครั้ง'}</button>;
  const write = <button type="button" className="brief-link" onClick={() => setWriting(channel?.style ?? '')}>{channel?.style ? 'แก้ข้อความ' : 'เขียนเอง'}</button>;
  const watch = channel?.can_watch && !channel.watching && <button type="button" className="brief-link" onClick={onWatch}>{channel.style ? 'ให้ AI ดูคลิปใหม่' : 'ให้ AI ดูคลิป'}</button>;
  const counted = channel?.status === 'ready' && channel.counted === 'likes' ? 'ไลก์' : 'วิว';
  const lines = styleLines(channel?.style ?? '');
  if (!busy && !failure && !channel) return null;
  return <section className="brief-channel" aria-label={`ช่องของ ${kol}`} aria-live="polite">
    {busy && <p>กำลังดูว่าช่องนี้คนชอบดูอะไร AI จะได้แนะนำให้เข้ากับช่อง</p>}
    {failure && <p className="brief-channel__failure">ทำไม่สำเร็จ: {failure} {!channel && again}</p>}
    {channel && writing !== undefined ? <div className="sv-form__field"><label htmlFor="channel-style">ตัวตนและความถนัดของช่อง {kol}</label>
      <textarea id="channel-style" className="textarea" rows={12} maxLength={3500} placeholder={example} value={writing} onChange={(event) => setWriting(event.target.value)} />
      <p>ใช้กับทุกบรีฟของ KOL คนนี้ เขียนเฉพาะเรื่องของช่องและหน้ากล้อง ไม่ใส่เรื่องส่วนตัว</p>
      <div className="brief-channel__do"><button type="button" className="btn btn--primary" disabled={saving} onClick={() => void save()}>{saving ? 'กำลังบันทึก' : 'บันทึก'}</button>
        <button type="button" className="btn" disabled={saving} onClick={() => setWriting(undefined)}>ยกเลิก</button></div></div>
      : channel && <>{channel.watching && <p>AI กำลังดูคลิปและอ่านโพสต์ของช่องนี้ เพื่อสรุปตัวตนและเรื่องที่ถนัด ปกติไม่เกิน 2 นาที ระหว่างนี้กรอกช่องอื่นต่อได้</p>}
        {lines.length ? <details className="brief-tips"><summary><b>ตัวตนของช่อง {kol}</b> <span>{lines[0][1]}</span></summary>
          <p>{channel.style_edited ? 'ทีมแก้ข้อความนี้แล้ว' : 'AI สรุปจากโพสต์และคลิปของช่องนี้ อ่านทวนก่อนใช้'} AI จะเสนอมุมเล่าจากเรื่องที่ช่องถนัด</p>
          <dl>{lines.map(([label, text]) => <div key={label + text}>{label && <dt>{label}</dt>}<dd>{text}</dd></div>)}</dl>
          <div className="brief-channel__do">{write}{watch}</div></details>
          : !channel.watching && <p>{channel.watch_failed ? 'AI ยังดูคลิปของช่องนี้ไม่สำเร็จ' : channel.status === 'ready' ? 'AI ยังไม่รู้ตัวตนและเรื่องที่ช่องนี้ถนัด' : `${channel.message} AI จึงยังไม่รู้จักช่องนี้`} <span className="brief-channel__do">{watch}{write}{channel.status === 'failed' && again}</span></p>}
        {channel.status === 'ready' && <details className="brief-tips"><summary>AI อ่าน {channel.read} โพสต์ล่าสุดของช่องนี้แล้ว</summary>
          <p>โพสต์ทั่วไปได้ราว {channel.usual.toLocaleString('th-TH')} {counted}{channel.seconds ? ` คลิปยาวราว ${channel.seconds} วินาที` : ''} โพสต์ที่คนดูมากที่สุด</p>
          <ol>{channel.best.map((post) => <li key={post.url || post.text}><a href={post.url} target="_blank" rel="noreferrer noopener">{post.text}</a> <small>{(post[channel.counted] ?? 0).toLocaleString('th-TH')} {counted}</small></li>)}</ol>
          <p>{again}</p></details>}</>}
  </section>;
}
