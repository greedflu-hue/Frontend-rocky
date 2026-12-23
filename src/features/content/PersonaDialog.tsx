import { useEffect, useState } from 'react';
import { api, post } from '../../api';
import { FormDialog } from '../../components/FormDialog';
import { Loading } from '../../components/Loading';
import { errorMessage } from '../../lib/presentation';

type Persona = { persona: string; editable: boolean };

/** What the AI compares every concept with. Everyone may read it; the lead writes it. */
export function PersonaDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [saved, setSaved] = useState<Persona>();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Persona>('content/persona/').then((result) => { setSaved(result); setText(result.persona); }, (reason) => setError(errorMessage(reason))); }, []);
  async function save() {
    setBusy(true);
    setError('');
    try { await post('content/persona/', { persona: text }); onSaved(); }
    catch (reason) { setError(errorMessage(reason)); setBusy(false); }
  }
  return <FormDialog title="Brand Persona" submitLabel={saved?.editable ? 'บันทึก' : undefined} busyLabel="กำลังบันทึก…" busy={busy} onClose={onClose}
    onSubmit={() => { if (text === saved?.persona) onClose(); else void save(); }}>
    <p>AI ใช้ข้อความนี้เทียบกับทุก concept และดราฟต์{saved && !saved.editable && ' เฉพาะผู้ดูแลหลักที่แก้ได้'}</p>
    {!saved && !error && <Loading label="กำลังโหลด Persona" />}
    {saved && <textarea className="textarea" rows={12} readOnly={!saved.editable} value={text} maxLength={12000} aria-label="Brand Persona" onChange={(event) => setText(event.target.value)} />}
    {error && <p role="alert" className="content-error">{error}</p>}
  </FormDialog>;
}
