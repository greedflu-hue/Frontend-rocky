import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { api } from '../../api';
import { errorMessage } from '../../lib/presentation';
import { smallJpeg } from '../../lib/smallJpeg';
import { MAX_IMAGES, type Brief, type BriefImage } from './brief';

/** The pictures of one product or scene; each opens in full. */
export function Pictures({ images, of, src, onRemove, busy }: { images: BriefImage[]; of: string; src: (image: BriefImage) => string; onRemove?: (image: BriefImage) => void; busy?: boolean }) {
  return !!images.length && <ul className="brief-images">{images.map((image, index) => <li key={image.id}>
    <a href={src(image)} target="_blank" rel="noreferrer noopener"><img src={src(image)} alt={`${of} ภาพที่ ${index + 1}`} loading="lazy" /></a>
    {onRemove && <button type="button" disabled={busy} aria-label={`ลบ ${of} ภาพที่ ${index + 1}`} onClick={() => onRemove(image)}><X size={18} aria-hidden="true" /></button>}</li>)}</ul>;
}

/** Adds and removes the pictures of one product or scene. They are saved at once, apart from the text. */
export function ImageField({ brief, slot, label, of, src, show }: { brief: Brief; slot: string; label: string; of: string; src: (image: BriefImage) => string; show: (next: Brief) => unknown }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const images = brief.images.filter((image) => image.slot === slot), room = MAX_IMAGES - images.length;

  async function attempt(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try { await action(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const add = (files: File[]) => void attempt(async () => {
    for (const file of files.slice(0, room)) {
      const body = new FormData();
      body.append('slot', slot);
      body.append('file', await smallJpeg(file, 1600), 'image.jpg');
      show(await api<Brief>(`content/briefs/${brief.id}/images/`, { method: 'POST', body }));
    }
    if (files.length > room) throw new Error(`ใส่ได้ไม่เกิน ${MAX_IMAGES} ภาพ อีก ${files.length - room} ภาพไม่ได้ใส่`);
  });
  const remove = (image: BriefImage) => void attempt(async () => show(await api<Brief>(`content/briefs/${brief.id}/images/${image.id}/`, { method: 'DELETE' })));

  return <div className="brief-cell" data-wide><fieldset className="sv-form__field brief-pick" aria-label={`${label} ${of}`}>
    <legend>{label}</legend>
    <Pictures images={images} of={of} src={src} onRemove={remove} busy={busy} />
    <input ref={picker} type="file" multiple hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => { add(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
    {room > 0 && <p><button type="button" className="btn" disabled={busy} onClick={() => picker.current?.click()}><ImagePlus size={16} aria-hidden="true" />{busy ? 'กำลังบันทึกภาพ…' : 'เพิ่มภาพ'}</button>
      <small>{images.length ? `ใส่ได้อีก ${room} ภาพ` : `JPG, PNG หรือ WebP ไม่เกิน ${MAX_IMAGES} ภาพ`}</small></p>}
    {error && <p role="alert" className="content-error">{error}</p>}
  </fieldset></div>;
}
