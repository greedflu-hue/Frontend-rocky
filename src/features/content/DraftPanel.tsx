import { useRef, useState } from 'react';
import { Download, Send, Trash2, Upload } from 'lucide-react';
import { api, post } from '../../api';
import { errorMessage, formatDate, formatDay } from '../../lib/presentation';
import { chosenPlatforms, draftStatuses, lackingProof, type Asset, type ContentItem } from './content';

type Upload = { asset: Asset; upload_url: string };
const size = (bytes: number) => bytes >= 2 ** 20 ? `${(bytes / 2 ** 20).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
const stages = new Set(['concept_approved', 'draft_ai_reviewing', 'draft_need_revision', 'draft_pending_lead', 'draft_approved', 'posted']);

// The browser sends the file straight to storage; the server then checks what arrived.
async function send(item: ContentItem, file: File, fields: { kind: 'draft' | 'proof'; platform?: string }) {
  const { asset, upload_url } = await post<Upload>(`content/items/${item.id}/assets/`, {
    ...fields, filename: file.name, content_type: file.type, size: file.size,
  });
  const body = new FormData();
  body.append('cacheControl', '3600');
  body.append('', file);
  const response = await fetch(upload_url, { method: 'PUT', body }).catch(() => { throw new Error('ส่งไฟล์ไปที่เก็บไฟล์ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); });
  if (!response.ok) {
    await api(`content/items/${item.id}/assets/${asset.id}/`, { method: 'DELETE' }).catch(() => undefined);
    throw new Error(`เก็บไฟล์ไม่สำเร็จ (HTTP ${response.status}) ไฟล์อาจใหญ่เกินที่เก็บไฟล์รับได้`);
  }
  await post(`content/items/${item.id}/assets/${asset.id}/`);
}

async function open(item: ContentItem, asset: Asset) {
  const { url } = await api<{ url: string }>(`content/items/${item.id}/assets/${asset.id}/url/`);
  window.open(url, '_blank', 'noopener');
}

function Files({ item, assets, editable, busy, onRemove }: {
  item: ContentItem; assets: Asset[]; editable: boolean; busy: boolean; onRemove: (asset: Asset) => void;
}) {
  return <ul className="content-files">{assets.map((asset) => <li key={asset.id}>
    <span>{asset.filename} <small>{size(asset.size)}</small></span>
    <button type="button" className="btn" onClick={() => void open(item, asset).catch(() => undefined)}><Download size={16} aria-hidden="true" />ดู</button>
    {editable && <button type="button" className="btn" disabled={busy} aria-label={`ลบ ${asset.filename}`} onClick={() => onRemove(asset)}><Trash2 size={16} aria-hidden="true" /></button>}
  </li>)}</ul>;
}

export function DraftPanel({ item, direct, mine, busy, onChanged, onSubmit }: {
  item: ContentItem; direct: boolean; mine: boolean; busy: boolean; onChanged: () => Promise<unknown>; onSubmit: () => void;
}) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [caption, setCaption] = useState(item.draft_caption);
  const [links, setLinks] = useState<Record<string, string>>(item.post_links);
  const [date, setDate] = useState(item.actual_post_date ?? '');
  const picker = useRef<HTMLInputElement>(null);
  if (!stages.has(item.status)) return null;

  const editing = mine && draftStatuses.includes(item.status);
  const closing = mine && item.status === 'draft_approved';
  const drafts = item.assets.filter((asset) => asset.kind === 'draft');
  const proofs = item.assets.filter((asset) => asset.kind === 'proof');
  const off = busy || working;

  async function attempt(action: () => Promise<unknown>) {
    setWorking(true);
    setError('');
    try { await action(); await onChanged(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setWorking(false); }
  }
  const upload = (files: FileList | null, fields: { kind: 'draft' | 'proof'; platform?: string }) => {
    const list = Array.from(files ?? []);
    if (list.length) void attempt(async () => { for (const file of list) await send(item, file, fields); });
  };
  const remove = (asset: Asset) => void attempt(() => api(`content/items/${item.id}/assets/${asset.id}/`, { method: 'DELETE' }));
  const filled = Object.fromEntries(Object.entries(links).filter(([, url]) => url.trim()));

  return <section className="content-draft" aria-label="ดราฟต์และหลักฐานการโพสต์">
    <h3>ดราฟต์</h3>
    {item.draft_lead_comment && <p className="content-lead"><b>{item.draft_decided_by}</b> {['draft_approved', 'posted'].includes(item.status) ? 'อนุมัติ' : 'ส่งกลับ'}
      {item.draft_decided_at && ` (${formatDate(item.draft_decided_at)})`}: {item.draft_lead_comment}</p>}
    {item.draft_ai_feedback.error && <p className="content-error">AI ตรวจดราฟต์ไม่สำเร็จ: {item.draft_ai_feedback.error}</p>}
    {item.draft_ai_feedback.score !== undefined && <div className="content-review" data-tone={item.draft_ai_feedback.pass ? 'pass' : 'miss'}>
      <h4>ผลตรวจดราฟต์จาก AI {item.draft_ai_feedback.score}/100 · {item.draft_ai_feedback.pass ? 'ผ่าน' : 'ยังไม่ผ่าน'}</h4>
      <p>{item.draft_ai_feedback.summary}</p>
      {!!item.draft_ai_feedback.fixes?.length && <ul>{item.draft_ai_feedback.fixes.map((line) => <li key={line}>{line}</li>)}</ul>}
    </div>}
    {editing ? <>
      <div className="sv-form__field"><label htmlFor={`caption-${item.id}`}>แคปชันที่จะโพสต์</label>
        <textarea id={`caption-${item.id}`} className="textarea" rows={3} maxLength={4000} value={caption} onChange={(event) => setCaption(event.target.value)} /></div>
      <Files item={item} assets={drafts} editable busy={off} onRemove={remove} />
      <input ref={picker} type="file" multiple hidden accept="video/mp4,video/quicktime,image/jpeg,image/png,image/webp"
        onChange={(event) => { upload(event.target.files, { kind: 'draft' }); event.target.value = ''; }} />
      <div className="content-item__actions">
        <button type="button" className="btn" disabled={off} onClick={() => picker.current?.click()}><Upload size={16} aria-hidden="true" />{working ? 'กำลังอัปโหลด…' : 'เพิ่มไฟล์ (วิดีโอ ≤ 50 MB, ภาพ)'}</button>
        <button type="button" className="btn btn--primary" disabled={off || !drafts.length || !caption.trim()}
          onClick={() => void attempt(async () => { if (caption !== item.draft_caption) await post(`content/items/${item.id}/`, { draft_caption: caption }); onSubmit(); })}>
          <Send size={16} aria-hidden="true" />{direct ? 'ส่งดราฟต์ให้ผู้ดูแลหลัก' : 'ส่งดราฟต์ให้ AI ตรวจ'}</button>
      </div>
    </> : <>
      {item.draft_caption && <p className="content-draft__caption">{item.draft_caption}</p>}
      {!!drafts.length && <Files item={item} assets={drafts} editable={false} busy={off} onRemove={remove} />}
      {item.status === 'draft_approved' || item.status === 'posted' ? <p>ไฟล์ดราฟต์ถูกลบออกจากที่เก็บหลังอนุมัติ ใช้ลิงก์โพสต์จริงแทน</p> : null}
    </>}
    {(item.status === 'draft_approved' || item.status === 'posted') && <>
      <h3>หลักฐานการโพสต์</h3>
      <p className="content-draft__hint">แนบภาพหน้าจอให้ครบทุกแพลตฟอร์มที่เลือก (jpg, png, webp ไม่เกิน 10 MB) จึงปิดงานได้</p>
      <ul className="content-proofs">{chosenPlatforms(item).map((platform) => {
        const proof = proofs.find((asset) => asset.platform === platform);
        return <li key={platform}>
          <b>{platform}</b>
          {proof ? <Files item={item} assets={[proof]} editable={closing} busy={off} onRemove={remove} />
            : closing ? <label className="btn"><Upload size={16} aria-hidden="true" />แนบภาพ
              <input type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={off}
                onChange={(event) => { upload(event.target.files, { kind: 'proof', platform }); event.target.value = ''; }} /></label>
              : <span>ไม่มี</span>}
          {closing ? <input className="input" aria-label={`ลิงก์โพสต์ ${platform}`} placeholder="https://… (ไม่บังคับ)" value={links[platform] ?? ''} maxLength={500}
            onChange={(event) => setLinks({ ...links, [platform]: event.target.value })} />
            : item.post_links[platform] && <a href={item.post_links[platform]} target="_blank" rel="noreferrer">ลิงก์โพสต์</a>}
        </li>;
      })}</ul>
      {closing && <div className="content-item__actions">
        <label>วันที่โพสต์จริง <input type="date" className="input" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <button type="button" className="btn btn--primary" disabled={off || lackingProof(item).length > 0 || !date}
          onClick={() => void attempt(() => post(`content/items/${item.id}/post/`, { actual_post_date: date, post_links: filled }))}>ปิดงาน (โพสต์แล้ว)</button>
      </div>}
      {item.status === 'posted' && item.actual_post_date && <p>โพสต์จริงเมื่อ {formatDay(item.actual_post_date)}</p>}
    </>}
    {error && <p role="alert" className="content-error">{error}</p>}
  </section>;
}
