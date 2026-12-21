import { useState } from 'react';
import { Download, Send } from 'lucide-react';
import { api, post } from '../../api';
import { errorMessage, formatDate } from '../../lib/presentation';
import { chosenPlatforms, metricLabels, verdictFor, type ContentItem, type Metrics } from './content';

const names = Object.keys(metricLabels) as (keyof Metrics)[];
type Typed = Record<string, Partial<Record<keyof Metrics, string>>>;

export function PerformancePanel({ item, mine, busy, onChanged }: {
  item: ContentItem; mine: boolean; busy: boolean; onChanged: () => Promise<unknown>;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [filled, setFilled] = useState('');
  const [typed, setTyped] = useState<Typed>(() => Object.fromEntries(Object.entries(item.metrics).map(([platform, numbers]) =>
    [platform, Object.fromEntries(names.map((name) => [name, String(numbers[name])]))])));
  if (item.status !== 'posted') return null;
  const feedback = item.performance_feedback;
  const off = busy || working || !!feedback.pending;

  // A platform left completely empty is skipped; a started one must have every number.
  const platforms = chosenPlatforms(item);
  const started = platforms.filter((platform) => names.some((name) => typed[platform]?.[name]));
  const complete = started.length > 0 && started.every((platform) => names.every((name) => /^\d{1,10}$/.test(typed[platform]?.[name] ?? '')));

  async function send() {
    setWorking(true);
    setError('');
    try {
      const metrics = Object.fromEntries(started.map((platform) =>
        [platform, Object.fromEntries(names.map((name) => [name, Number(typed[platform]?.[name])]))]));
      await post(`content/items/${item.id}/metrics/`, { metrics });
      await onChanged();
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setWorking(false); }
  }

  async function fill() {
    setWorking(true);
    setError('');
    setFilled('');
    try {
      const { TikTok } = await api<{ TikTok: { checked_at: string; numbers: Metrics } | null }>(`content/items/${item.id}/metrics/`);
      if (!TikTok) return setFilled('ระบบยังไม่มียอดของคลิปนี้ ลองใหม่ภายหลังหรือกรอกเอง');
      setTyped((all) => ({ ...all, TikTok: Object.fromEntries(names.map((name) => [name, String(TikTok.numbers[name])])) }));
      setFilled(`ใส่ยอด TikTok ณ ${formatDate(TikTok.checked_at)} แล้ว`);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setWorking(false); }
  }

  return <section className="content-draft" aria-label="ผลหลังโพสต์">
    <h3>ผลหลังโพสต์</h3>
    {feedback.pending && <p role="status">AI กำลังประเมินผล…</p>}
    {feedback.error && <p className="content-error">AI ประเมินผลไม่สำเร็จ: {feedback.error}</p>}
    {feedback.score !== undefined && <div className="content-review" data-tone={feedback.score >= 60 ? 'pass' : 'miss'}>
      <h4>คะแนน {feedback.score}/100 · {verdictFor(feedback.score)}</h4>
      <p>{feedback.summary}</p>
      {!!feedback.strengths?.length && <><h4>ทำได้ดี</h4><ul>{feedback.strengths.map((line) => <li key={line}>{line}</li>)}</ul></>}
      {!!feedback.fixes?.length && <><h4>รอบหน้าควรปรับ</h4><ul>{feedback.fixes.map((line) => <li key={line}>{line}</li>)}</ul></>}
    </div>}
    {mine && <p className="content-draft__hint">กรอกยอดของแพลตฟอร์มที่ต้องการให้ประเมิน (กรอกครบทุกช่องในแถวนั้น) ส่งใหม่ได้เมื่อยอดเปลี่ยน</p>}
    <ul className="content-metrics">{platforms.map((platform) => {
      const saved = item.metrics[platform];
      if (!mine && !saved) return null;
      return <li key={platform}>
        <b>{platform}</b>
        {names.map((name) => mine
          ? <label key={name}>{metricLabels[name]}<input className="input" type="text" inputMode="numeric" maxLength={10} disabled={off}
            value={typed[platform]?.[name] ?? ''}
            onChange={(event) => setTyped({ ...typed, [platform]: { ...typed[platform], [name]: event.target.value.replace(/\D/g, '') } })} /></label>
          : <span key={name}>{metricLabels[name]} {saved[name].toLocaleString('th-TH')}</span>)}
      </li>;
    })}</ul>
    {filled && <p role="status">{filled}</p>}
    {mine && <div className="content-item__actions">
      {item.post_links.TikTok && <button type="button" className="btn" disabled={off} onClick={() => void fill()}>
        <Download size={16} aria-hidden="true" />ดึงยอด TikTok</button>}
      <button type="button" className="btn btn--primary" disabled={off || !complete} onClick={() => void send()}>
        <Send size={16} aria-hidden="true" />ให้ AI ประเมินผล</button>
    </div>}
    {error && <p role="alert" className="content-error">{error}</p>}
  </section>;
}
