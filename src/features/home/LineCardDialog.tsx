import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, post } from '../../api';
import { Select } from '../../components/Select';
import { errorMessage, formatDate } from '../../lib/presentation';
import { Segmented } from './HomeParts';

/** One brand sends its own card; a list sends the table card. */
export type LineTarget = { brandId: number } | { brandIds: number[] };

type Delivery = {
  id: string; recipient_key: string; recipient_label: string; message: string; updated_at: string;
  status: 'pending' | 'accepted' | 'unknown' | 'failed'; can_retry: boolean; preview_hash: string;
};
type Card = {
  title: string; subtitle: string; columns: string[]; rows: string[][]; notes: [string, string][]; footnote: string; url: string; forward?: boolean;
};
type Options = {
  available: boolean; reason: string; card?: Card; preview_hash?: string;
  content?: { type: 'text'; text: string } | { type: 'flex' };
  recipients: { key: string; label: string }[]; deliveries: Delivery[];
};

const endpoint = 'home/brand-insights/line/';
const statusNames: Record<Delivery['status'], string> = {
  pending: 'กำลังรอผล', accepted: 'LINE รับคำขอแล้ว', unknown: 'ยังยืนยันผลไม่ได้', failed: 'LINE ไม่รับคำขอ',
};

export function LineCardDialog({ target, onClose }: { target: LineTarget | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState<Options>();
  const [recipient, setRecipient] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [version, setVersion] = useState(0);
  const [style, setStyle] = useState<'card' | 'text'>('card');
  const [copied, setCopied] = useState('');
  const body = !target ? null : { ...('brandId' in target ? { brand_id: target.brandId } : { brand_ids: target.brandIds }), style };
  const query = !target ? '' : `?style=${style}&` + ('brandId' in target ? `brand_id=${target.brandId}` : `brand_ids=${target.brandIds.join(',')}`);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (target && !element.open) element.showModal();
    if (!target && element.open) element.close();
  }, [target]);

  useEffect(() => { setOptions(undefined); setError(''); setConfirming(false); setCopied(''); }, [query]);
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    api<Options>(endpoint + query, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setOptions(result);
      setRecipient((current) => result.recipients.some((item) => item.key === current)
        ? current : result.recipients[0]?.key ?? '');
    }).catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, [query, version]);

  const selected = options?.recipients.find((item) => item.key === recipient);
  const delivery = options?.deliveries.find((item) => item.recipient_key === recipient
    && item.preview_hash === options.preview_hash);
  const canSend = !!options?.available && !!selected && !sending && (!delivery || delivery.can_retry);

  async function send() {
    if (!canSend || !body) return;
    setSending(true); setConfirming(false); setError('');
    try {
      await post(endpoint, { ...body, confirm: true, recipient_key: recipient, preview_hash: options?.preview_hash, retry: !!delivery });
    } catch (failure) {
      setError(`ส่ง LINE ไม่สำเร็จหรือยังยืนยันผลไม่ได้: ${errorMessage(failure)}`);
    } finally {
      setSending(false);
      setVersion((value) => value + 1);
    }
  }

  const card = options?.card;
  const message = options?.content?.type === 'text' ? options.content.text : '';

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied('คัดลอกแล้ว');
    } catch {
      setCopied('คัดลอกไม่สำเร็จ ลากคลุมข้อความแล้วคัดลอกเอง');
    }
  }

  return <dialog ref={dialog} className="lux-product-dialog lux-line-dialog" aria-label="ส่งสรุปทาง LINE"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
    <div className="lux-line-body">
      <header>
        <h2>ส่งสรุปทาง LINE</h2>
        <button type="button" className="lux-line-close" aria-label="ปิด" onClick={onClose}><X size={16} aria-hidden="true" /></button>
      </header>
      <Segmented label="รูปแบบข้อความ" value={style} onChange={setStyle}
        options={[{ value: 'card', label: 'การ์ด' }, { value: 'text', label: 'ข้อความ' }]} />
      {error && <p className="lux-line-error" role="alert">{error}</p>}
      {!options && !error && <p role="status">กำลังเตรียมตัวอย่าง</p>}
      {options && !options.available && <p className="lux-line-error">{options.reason} · ยังไม่ได้ส่งข้อความ</p>}
      {card && <>
        {message ? <>
          <p className="lux-line-text">{message}</p>
          <div className="lux-line-actions">
            <span role="status">{copied || 'ข้อความส่งต่อได้จากเมนูของ LINE'}</span>
            <button type="button" onClick={() => void copy()}>คัดลอกข้อความ</button>
          </div>
        </> : <div className="lux-line-card">
          <b>{card.title}</b>
          <small>{card.subtitle}</small>
          <table>
            {card.columns.length > 0 && <thead><tr>{card.columns.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>}
            <tbody>{card.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
          </table>
          {card.notes.map(([label, text]) => <p key={label}><small>{label}</small>{text}</p>)}
          <small>{card.footnote}</small>
          {card.forward && <small>บนการ์ดมีปุ่ม “ส่งต่อให้เพื่อน/กลุ่ม” ผู้ที่ได้รับต่อจะเห็นตัวเลขบนการ์ดด้วย</small>}
          <a href={card.url} target="_blank" rel="noreferrer">ลิงก์ปุ่มบนการ์ด</a>
        </div>}
        <label className="lux-line-field">
          <span>ผู้รับที่อนุมัติ</span>
          <Select className="select" value={recipient} disabled={sending}
            onChange={(event) => { setRecipient(event.target.value); setConfirming(false); setError(''); }}>
            {options.recipients.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </Select>
        </label>
        {delivery && <p className="lux-muted">{statusNames[delivery.status]} · {formatDate(delivery.updated_at)} · {delivery.message}</p>}
        {confirming
          ? <div className="lux-line-actions">
            <span>ส่ง{style === 'text' ? 'ข้อความ' : 'การ์ด'}นี้ถึง {selected?.label} จริงหรือไม่ อาจใช้โควตา LINE</span>
            <button type="button" className="lux-line-send" onClick={() => void send()}>ยืนยันส่ง</button>
            <button type="button" onClick={() => setConfirming(false)}>ยกเลิก</button>
          </div>
          : <div className="lux-line-actions">
            <button type="button" className="lux-line-send" disabled={!canSend} onClick={() => setConfirming(true)}>
              {sending ? 'กำลังส่ง' : delivery?.status === 'accepted' ? 'ส่งแล้ว' : delivery ? 'ลองคำขอเดิมซ้ำ' : 'ส่ง LINE'}
            </button>
          </div>}
      </>}
    </div>
  </dialog>;
}
