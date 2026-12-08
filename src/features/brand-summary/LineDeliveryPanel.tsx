import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice } from '../../components/RetroNotice';
import { errorMessage, formatDate } from '../../lib/presentation';
import { LineCard } from './LinePreview';
import { lineCopyText, type LineDraft } from './reportText';

type MessageContent = { type: 'text'; text: string } | { type: 'flex'; altText: string };

type Delivery = {
  id: string;
  recipient_key: string;
  recipient_label: string;
  status: 'pending' | 'accepted' | 'unknown' | 'failed';
  attempts: number;
  message: string;
  can_retry: boolean;
  updated_at: string;
  preview_hash?: string;
  content?: MessageContent;
  original_preview?: { draft: LineDraft; report_url: string; share_url: string };
};
type LineOptions = {
  available: boolean;
  reason: string;
  text: string;
  preview_hash: string;
  card_version?: number;
  content?: MessageContent;
  draft?: LineDraft;
  report_url?: string;
  share_url?: string;
  share_reason?: string;
  recipients: { key: string; label: string }[];
  deliveries: Delivery[];
};
const statusNames: Record<Delivery['status'], string> = {
  pending: 'กำลังรอผล', accepted: 'LINE รับคำขอแล้ว', unknown: 'ยังยืนยันผลไม่ได้', failed: 'LINE ไม่รับคำขอ',
};

export function LineDeliveryPanel({ jobId, ready, disabled }: { jobId: string; ready: boolean; disabled: boolean }) {
  const [options, setOptions] = useState<LineOptions>();
  const [recipient, setRecipient] = useState('');
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [version, setVersion] = useState(0);
  const [sending, setSending] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const endpoint = `brand-comparisons/jobs/${jobId}/line/`;
  const selected = options?.recipients.find((item) => item.key === recipient);
  const delivery = options?.deliveries.find((item) => item.recipient_key === recipient);
  const content = delivery?.content ?? options?.content;
  const supportsFlex = !!options?.content && !!options?.draft && !!options?.report_url;
  const supportsCurrentCard = options?.card_version === 2;
  const changedCard = delivery?.content?.type === 'flex' && delivery.preview_hash !== options?.preview_hash
    && !delivery.original_preview;
  const displayedPreview = delivery?.original_preview ?? options;
  const canSend = !!options?.available && !!selected && ready && !disabled && !sending && !loadError
    && supportsFlex && !changedCard && (!!delivery || supportsCurrentCard) && (!delivery || delivery.can_retry);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError('');
    setOptions(undefined);
    api<LineOptions>(endpoint, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setOptions(result);
      setRecipient((current) => result.recipients.some((item) => item.key === current)
        ? current : result.recipients[0]?.key ?? '');
    }).catch((failure) => {
      if (!controller.signal.aborted) setLoadError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [endpoint, ready, version]);

  async function send() {
    if (!canSend || !options) return;
    setSending(true); setActionError('');
    try {
      await post<Delivery>(endpoint, {
        confirm: true, recipient_key: recipient, preview_hash: delivery?.preview_hash ?? options.preview_hash,
        card_version: options.card_version, retry: !!delivery,
      });
    } catch (failure) {
      setActionError(`ส่ง LINE ไม่สำเร็จหรือยังยืนยันผลไม่ได้: ${errorMessage(failure)}`);
    } finally {
      setSending(false);
      setVersion((value) => value + 1);
    }
  }

  return <section className="cmp-panel" aria-labelledby={`line-send-${jobId}`}>
    <div className="cmp-panel__head"><h3 id={`line-send-${jobId}`}>ส่ง LINE จริง · การ์ดสรุปพร้อมลิงก์</h3></div>
    <p className="cmp-note">ส่งได้เฉพาะรายงานที่ตรวจแล้วและผู้รับที่ผู้ดูแลอนุมัติ ลิงก์ฉบับเต็มยังต้องเข้าสู่ระบบ อาจใช้โควตาข้อความ LINE</p>
    {loadError && <Notice>โหลดสถานะ LINE ไม่สำเร็จ: {loadError}</Notice>}
    {actionError && <Notice>{actionError}</Notice>}
    {!options && !loadError && <p role="status">กำลังตรวจการตั้งค่า LINE</p>}
    {options && !options.available && <Notice tone="warn">{options.reason} · ยังไม่ได้ส่งข้อความ</Notice>}
    {options?.available && <>
      {!supportsFlex && <Notice tone="warn">API ยังไม่รองรับการ์ด Flex กรุณารอ backend deploy ให้ตรงรุ่น ระบบจะไม่ส่งข้อความล้วนแทนโดยอัตโนมัติ</Notice>}
      {supportsFlex && !supportsCurrentCard && !delivery && <Notice tone="warn">API ยังไม่รองรับการ์ดสรุปรุ่นใหม่ กรุณารอ backend deploy ให้ตรงรุ่นก่อนส่ง</Notice>}
      <div className="field">
        <label htmlFor={`line-recipient-${jobId}`}>ผู้รับที่อนุมัติ</label>
        <select id={`line-recipient-${jobId}`} className="select" value={recipient} disabled={sending || disabled}
          onChange={(event) => { setRecipient(event.target.value); setActionError(''); }}>
          {options.recipients.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </div>
      <details className="cmp-line-preview">
        <summary>ตรวจข้อความที่จะส่งจริง</summary>
        {content?.type === 'text' ? <>
          <p className="cmp-note">คำขอเดิมเป็นข้อความล้วน การลองซ้ำจะไม่เปลี่ยนเป็นการ์ดหรือสร้างรหัสส่งใหม่</p>
          <p className="whitespace-pre-wrap break-words p-4 text-sm">{content.text}</p>
        </> : changedCard ? <Notice tone="warn">คำขอเดิมไม่ตรงกับการ์ดปัจจุบัน จึงไม่ให้ลองส่งซ้ำด้วยข้อมูลใหม่</Notice>
          : displayedPreview?.draft && displayedPreview.report_url
            ? <LineCard draft={displayedPreview.draft} reportUrl={displayedPreview.report_url} shareUrl={displayedPreview.share_url} />
            : <p className="whitespace-pre-wrap break-words p-4 text-sm">{options.text}</p>}
      </details>
      {options.share_reason && <Notice tone="warn">{options.share_reason}</Notice>}
      {ready && options.share_url && <a className="btn" href={options.share_url}>เลือกเพื่อน/กลุ่มเพื่อส่งต่อการ์ดผ่าน LINE</a>}
      <p className="cmp-note">ส่งต่อผ่าน LINE ในนามผู้เลือกผู้รับ ไม่ใช่ OA ส่งอัตโนมัติ คนรับเห็นการ์ดสรุป ส่วนรายงานฉบับเต็มยังต้องเข้าสู่ระบบ</p>
      {!ready && <Notice tone="warn">ตรวจรายงานและเปลี่ยนเป็นพร้อมแชร์ก่อนส่ง</Notice>}
      <div className="cmp-actions">
        <button type="button" className="btn btn--primary" disabled={!canSend} onClick={() => setConfirmation(true)}>
          {sending ? 'กำลังส่ง LINE' : delivery?.status === 'accepted' ? 'LINE รับคำขอแล้ว'
            : delivery ? 'ลองคำขอเดิมซ้ำอย่างปลอดภัย' : 'ส่ง LINE ถึงผู้รับนี้'}
        </button>
      </div>
    </>}
    <div className="cmp-actions">
      <button type="button" className="btn" disabled={sending} onClick={() => setVersion((value) => value + 1)}>ตรวจสถานะ LINE อีกครั้ง</button>
    </div>
    {!!options?.deliveries.length && <ul aria-label="ประวัติการส่ง LINE" className="grid gap-3">
      {options.deliveries.map((item) => <li key={item.id} className="border border-line p-3 text-sm">
        <strong>{item.recipient_label} · {statusNames[item.status]}</strong>
        <p>{item.message}</p>
        <p className="cmp-note">ล่าสุด {formatDate(item.updated_at)} · ส่งคำขอ {item.attempts} ครั้ง</p>
      </li>)}
    </ul>}
    <p className="cmp-note">“LINE รับคำขอแล้ว” ไม่ยืนยันการได้รับหรือการอ่าน ไม่มีการส่งซ้ำอัตโนมัติ เมื่อผลไม่แน่นอนให้ใช้คำขอเดิมเท่านั้น ระบบปิดการลองซ้ำหลัง 23 ชั่วโมง</p>
    <ConfirmDialog open={confirmation} title={delivery ? 'ยืนยันลองคำขอ LINE เดิมซ้ำ' : 'ยืนยันส่งข้อความ LINE จริง'}
      description={`ส่งข้อความสรุปและลิงก์รายงานถึง ${selected?.label ?? ''} หรือไม่? อาจใช้โควตา LINE${delivery ? ' จะใช้ข้อความ ผู้รับ และรหัสคำขอเดิมเพื่อกันส่งซ้ำ' : ''}`}
      cancelLabel="กลับไปตรวจ" confirmLabel={delivery ? 'ยืนยันลองคำขอเดิม' : 'ยืนยันส่ง LINE'}
      onClose={() => setConfirmation(false)} onConfirm={() => { setConfirmation(false); void send(); }}>
      <p>ตรวจเนื้อหาและรายงานต้นทางก่อนยืนยัน ข้อสังเกตเป็นสมมติฐานจาก AI</p>
      {content?.type === 'text' ? <p className="whitespace-pre-wrap">{content.text}</p>
        : displayedPreview?.draft && displayedPreview.report_url && <>
          <p className="whitespace-pre-wrap">{lineCopyText(displayedPreview.draft, displayedPreview.report_url)}</p>
          {displayedPreview.share_url && <p>การ์ดมีปุ่มส่งต่อผ่าน LINE</p>}
        </>}
    </ConfirmDialog>
  </section>;
}
