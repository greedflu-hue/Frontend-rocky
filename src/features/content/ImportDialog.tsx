import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../../api';
import { FormDialog } from '../../components/FormDialog';
import { errorMessage, formatDay } from '../../lib/presentation';

type Row = { row: number; plan_date: string | null; concept_name: string; errors: string[]; missing: string[]; duplicate: boolean };
type Checked = { ready: number; rows: Row[] };

const note = ({ errors, duplicate, missing }: Row) => errors.length ? errors.join(' · ')
  : duplicate ? 'มีงานวันและชื่อเดียวกันแล้ว จะข้าม' : missing.length ? `ยังขาด ${missing.join(', ')} กรอกต่อบนเว็บได้` : 'ครบ พร้อมส่งตรวจ';

/** Choose a file, see what every row becomes, then add the rows as drafts. */
export function ImportDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (count: number, month: string) => void }) {
  const [file, setFile] = useState<File>();
  const [checked, setChecked] = useState<Checked>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send<T>(chosen: File, save: boolean) {
    const body = new FormData();
    body.append('file', chosen);
    if (save) body.append('save', '1');
    return api<T>('content/items/import/', { method: 'POST', body });
  }
  async function check(chosen?: File) {
    setFile(chosen);
    setChecked(undefined);
    setError('');
    if (!chosen) return;
    setBusy(true);
    try { setChecked(await send<Checked>(chosen, false)); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!file || !checked) return setError(error || 'เลือกไฟล์ Excel ก่อน');
    if (wrong) return setError('แก้แถวที่ผิดในไฟล์ แล้วเลือกไฟล์ใหม่');
    if (!checked.ready) return setError('ไม่มีงานใหม่ในไฟล์นี้');
    setBusy(true);
    setError('');
    try {
      const { created, month } = await send<{ created: number; month: string | null }>(file, true);
      if (month) return onSaved(created, month);
      setError('ไม่มีงานใหม่ในไฟล์นี้');
    } catch (reason) { setError(errorMessage(reason)); }
    setBusy(false);
  }

  const wrong = checked?.rows.filter((row) => row.errors.length).length ?? 0;
  return <FormDialog title="นำเข้าปฏิทินจาก Excel" submitLabel={checked?.ready && !wrong ? `เพิ่มร่าง ${checked.ready} งาน` : 'เพิ่มร่าง'}
    busyLabel={checked ? 'กำลังเพิ่ม…' : 'กำลังตรวจไฟล์…'} busy={busy} onClose={onClose} onSubmit={() => void save()}>
    <p>กรอก 1 แถวต่อ 1 งานในไฟล์ตัวอย่าง แล้วเลือกไฟล์นั้น</p>
    <div><a className="btn" href="/api/content/items/template/" download><Download size={16} aria-hidden="true" />ดาวน์โหลดไฟล์ตัวอย่าง</a></div>
    <div className="sv-form__field"><label htmlFor="content-file">ไฟล์ Excel (.xlsx)</label>
      <input id="content-file" type="file" className="input" accept=".xlsx" disabled={busy}
        onClick={(event) => { event.currentTarget.value = ''; }} // so the same file can be chosen again after a fix
        onChange={(event) => void check(event.target.files?.[0])} /></div>
    {checked && <>
      <p role="status">พบ {checked.rows.length} งาน{wrong ? ` ต้องแก้ ${wrong} แถว` : ''}</p>
      <ul className="content-import">{checked.rows.map((row) => <li key={row.row} data-state={row.errors.length ? 'error' : undefined}>
        <b>แถว {row.row}</b> {row.plan_date && formatDay(row.plan_date)} {row.concept_name || 'ยังไม่ตั้งชื่อ concept'}<small>{note(row)}</small></li>)}</ul>
    </>}
    {error && <p role="alert" className="content-error">{error}</p>}
  </FormDialog>;
}
