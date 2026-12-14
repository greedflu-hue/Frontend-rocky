import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, Link2, Play, Trash2 } from 'lucide-react';
import { post, type RunRequest, type SavedBrand, type Stage, type RecordedStage } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { controlStyles, panelStyles, textLinkStyles } from '../../components/uiStyles';
import { errorMessage } from '../../lib/presentation';
import { Loading } from '../../components/Loading';

export const stageLabels: Record<RecordedStage, string> = {
  kalodata: 'ข้อมูลคลิปจาก Kalodata',
  products: 'ข้อมูลสินค้าในคลิป',
  video: 'ไฟล์ MP4',
  tiktok_url: 'ลิงก์คลิป TikTok',
  tiktok_metadata: 'ข้อมูล TikTok',
  tiktok_comments: 'คอมเมนต์ TikTok',
  gemini: 'รายงาน Gemini จากวิดีโอ',
};

// 'tiktok_url' is paused: the server drops it unless KALOSIGHT_TIKTOK_LINKS is set.
const options: Stage[] = ['kalodata', 'products', 'video', 'gemini'];
const optionalStages = options.filter((stage) => stage !== "kalodata");
const choiceStyle = 'flex min-h-10 cursor-pointer items-start gap-2.5 py-2 text-sm has-disabled:cursor-default';
const checkStyle = 'size-4 shrink-0 translate-y-0.5 accent-primary';

function SelectAll({ count, total, onChange }: { count: number; total: number; onChange: (checked: boolean) => void }) {
  return <label className={choiceStyle}>
    <input type="checkbox" className={checkStyle} checked={total > 0 && count === total} disabled={!total}
      ref={(input) => { if (input) input.indeterminate = count > 0 && count < total; }}
      onChange={(event) => onChange(event.currentTarget.checked)} />
    เลือกทั้งหมด
  </label>;
}

function SelectionDropdown({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return <details className="run-disclosure group min-w-0 rounded-lg border border-line">
    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-sky-panel [&::-webkit-details-marker]:hidden">
      <span className="min-w-0 flex-1 font-bold">{title}</span>
      <span className="shrink-0 text-muted">{count}</span>
      <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden="true" />
    </summary>
    <div className="border-t border-line">{children}</div>
  </details>;
}

export function RunSelectionForm({ brands, operator, startBusy, disabled, onStart, onSaved, onRemoved }: {
  brands?: SavedBrand[]; operator: boolean; startBusy: boolean; disabled: boolean;
  onStart: (request: RunRequest) => void; onSaved: (brand: SavedBrand) => void;
  onRemoved: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [stages, setStages] = useState<Stage[]>(['kalodata', 'video']);
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [invalidField, setInvalidField] = useState<'url' | 'name'>('url');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleteTargets, setDeleteTargets] = useState<SavedBrand[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteNotice, setDeleteNotice] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const selectedBrands = brands?.filter((brand) => selected.includes(brand.id)) ?? [];
  const ids = selectedBrands.map((brand) => brand.id);

  async function removeBrands() {
    const brandIds = deleteTargets.map((brand) => brand.id);
    setDeleting(true);
    setDeleteError('');
    try {
      await post<void>('saved-brands/delete/', { brand_ids: brandIds });
      onRemoved(brandIds);
      setSelected((previous) => previous.filter((id) => !brandIds.includes(id)));
      setDeleteTargets([]);
      setDeleteNotice('นำ ' + brandIds.length + ' แบรนด์ออกจากรายการแล้ว');
    } catch (failure) {
      setDeleteError(errorMessage(failure));
    } finally {
      setDeleting(false);
    }
  }

  function toggleStage(stage: Stage, checked: boolean) {
    setStages((previous) => options.filter((candidate) => {
      if (candidate === stage) return checked;
      if (candidate === 'video' && stage === 'gemini' && checked) return true;
      return previous.includes(candidate);
    }));
  }

  async function addBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!url.trim()) {
      setInvalidField('url'); setError('วางลิงก์หน้ารายละเอียดแบรนด์หรือร้านค้า Kalodata');
      field.current?.focus();
      return;
    }
    if (!name.trim()) {
      setInvalidField('name'); setError('กรอกชื่อแบรนด์');
      nameField.current?.focus();
      return;
    }
    setInvalidField('url');
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const brand = await post<SavedBrand>('saved-brands/', { url: url.trim(), name: name.trim() });
      onSaved(brand);
      setSelected((previous) => previous.includes(brand.id) ? previous : [...previous, brand.id]);
      setUrl('');
      setName('');
      setNotice(brands?.some((item) => item.id === brand.id) ? 'ลิงก์นี้อยู่ในรายการแล้ว' : 'เพิ่มแบรนด์แล้ว');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
      field.current?.focus();
    }
  }

  return <section className={panelStyles + ' run-form mb-[26px]'} aria-labelledby="saved-brands-title">
    <header className="run-form__head border-b border-line p-4 min-[670px]:p-[18px]">
      <div className="run-form__heading"><div><span className="eyebrow">01 · BUILD YOUR RUN</span>
        <h2 id="saved-brands-title">รายการแบรนด์ Kalodata</h2>
        <p>เตรียมแบรนด์และเลือกรูปแบบข้อมูลก่อนเริ่มรอบใหม่</p></div>
        <span className="tag tag--top">{brands ? `${brands.length} BRANDS` : 'BRANDS —'}</span></div>
      {operator && <form className="mt-3 grid gap-2" noValidate onSubmit={(event) => void addBrand(event)}>
        <div className="grid items-end gap-2 min-[800px]:grid-cols-[minmax(0,1fr)_minmax(160px,30%)_auto]">
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor="kalodata-brand-url" className="text-sm font-bold">ลิงก์แบรนด์หรือร้านค้า</label>
            <input id="kalodata-brand-url" ref={field} type="url" required maxLength={2048} className={controlStyles + ' min-w-0 text-sm'}
              placeholder="https://www.kalodata.com/brand/detail?…" value={url} readOnly={saving}
              onChange={(event) => { setUrl(event.currentTarget.value); setError(''); setNotice(''); }}
              aria-invalid={!!error && invalidField === 'url'} aria-describedby={error && invalidField === 'url' ? 'brand-form-error' : undefined} />
          </div>
          <div className="grid min-w-0 gap-1.5">
            <label htmlFor="kalodata-brand-name" className="text-sm font-bold">ชื่อแบรนด์</label>
            <input id="kalodata-brand-name" ref={nameField} required maxLength={240} className={controlStyles + ' min-w-0 text-sm'}
              value={name} readOnly={saving} onChange={(event) => { setName(event.currentTarget.value); setError(''); setNotice(''); }}
              aria-invalid={!!error && invalidField === 'name'} aria-describedby={error && invalidField === 'name' ? 'brand-form-error' : undefined} />
          </div>
          <Button type="submit" className="min-w-[124px] justify-self-start" disabled={saving}><Link2 size={16} aria-hidden="true" />{saving ? 'กำลังบันทึก' : 'เพิ่มแบรนด์'}</Button>
        </div>
        {error && <Alert id="brand-form-error" className="mt-1">{error}</Alert>}
        {notice && <p role="status" className="text-sm text-link">{notice}</p>}
      </form>}
    </header>
    <div className="run-form__choices grid items-start gap-4 p-4 min-[760px]:grid-cols-2 min-[670px]:p-[18px]">
      <SelectionDropdown title="แบรนด์ที่จะดึง"
        count={operator ? 'เลือก ' + ids.length + '/' + (brands?.length ?? 0) : (brands?.length ?? 0) + ' แบรนด์'}>
        <fieldset className="min-w-0 p-3" disabled={!operator || startBusy}>
          <legend className="sr-only">แบรนด์ที่จะดึง</legend>
          {operator && <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <SelectAll count={ids.length} total={brands?.length ?? 0} onChange={(checked) => setSelected(checked ? brands?.map((brand) => brand.id) ?? [] : [])} />
            <Button className="text-error-ink aria-disabled:cursor-default aria-disabled:opacity-50"
              aria-disabled={!ids.length || saving}
              onClick={() => {
                if (!ids.length || saving) return;
                setDeleteError('');
                setDeleteNotice('');
                setDeleteTargets(selectedBrands);
              }}>
              <Trash2 size={16} aria-hidden="true" />ลบแบรนด์ที่เลือก
            </Button>
          </div>}
          {operator && <p role="status" className="text-sm text-link">{deleteNotice}</p>}
          {!brands && <Loading label="กำลังโหลดรายการแบรนด์" size="inline" />}
          {brands?.length === 0 && <p className="py-2 text-sm text-muted">ยังไม่มีแบรนด์ในรายการ</p>}
          <ul className="max-h-64 divide-y divide-line overflow-y-auto">
            {brands?.map((brand) => <li key={brand.id}>
              {operator ? <label className={choiceStyle}>
                <input type="checkbox" className={checkStyle} checked={selected.includes(brand.id)}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setSelected((previous) => checked ? [...previous, brand.id] : previous.filter((id) => id !== brand.id));
                  }} />
                <span className="wrap-anywhere">{brand.name || 'รออ่านชื่อแบรนด์'}</span>
              </label> : <a className={textLinkStyles + ' py-2 text-sm wrap-anywhere'} href={brand.url} target="_blank" rel="noreferrer">{brand.name || 'รออ่านชื่อแบรนด์'}</a>}
            </li>)}
          </ul>
        </fieldset>
      </SelectionDropdown>
      {operator && <SelectionDropdown title="ข้อมูลที่จะดึง" count={'เลือก ' + stages.length + '/' + options.length}>
        <fieldset className="min-w-0 p-3" disabled={startBusy}>
          <legend className="sr-only">ข้อมูลที่จะดึง</legend>
          <SelectAll count={stages.length - 1} total={optionalStages.length}
            onChange={(checked) => setStages(checked ? options : ['kalodata'])} />
          <div className="divide-y divide-line">
            {options.map((stage) => <label className={choiceStyle} key={stage}>
              <input type="checkbox" className={checkStyle} checked={stages.includes(stage)}
                disabled={stage === 'kalodata' || (stage === 'video' && stages.includes('gemini'))}
                aria-describedby={stage === 'video' && stages.includes('gemini') ? 'gemini-video-hint' : undefined}
                onChange={(event) => toggleStage(stage, event.currentTarget.checked)} />
              {stageLabels[stage]}
            </label>)}
          </div>
          {stages.includes('gemini') && <p id="gemini-video-hint" className="text-sm text-muted">Gemini ใช้ไฟล์ MP4 เพื่อวิเคราะห์วิดีโอ</p>}
        </fieldset>
      </SelectionDropdown>}
    </div>
    {operator && <div className="run-form__action flex flex-wrap items-center justify-between gap-3 border-t border-line bg-sky-panel p-4 min-[670px]:p-[18px]">
      <div className="min-w-0 text-sm" aria-live="polite">
        <p className="font-bold">{ids.length ? 'เลือก ' + ids.length + ' แบรนด์' : 'เลือกอย่างน้อยหนึ่งแบรนด์'}</p>
        <p className="mt-1 text-muted">{stages.map((stage) => stageLabels[stage]).join(' · ')}</p>
      </div>
      <Button className="min-w-[139px]" variant="primary" disabled={disabled || startBusy || !ids.length}
        onClick={() => onStart({ brand_ids: ids, stages })}>
        <Play size={16} aria-hidden="true" />{startBusy ? 'กำลังส่งคำขอ' : 'เริ่มดึงข้อมูล'}
      </Button>
    </div>}
    {operator && <ConfirmDialog open={deleteTargets.length > 0}
      title={'ลบแบรนด์ ' + deleteTargets.length + ' รายการ?'}
      description="แบรนด์ที่เลือกจะถูกนำออกจากรายการสำหรับรอบใหม่ ประวัติรอบและผลที่บันทึกไว้ยังเปิดดูได้"
      cancelLabel="ยกเลิก" confirmLabel="ลบแบรนด์" pendingLabel="กำลังลบแบรนด์"
      pending={deleting} error={deleteError}
      onClose={() => setDeleteTargets([])} onConfirm={() => void removeBrands()}>
      <ul className="list-disc space-y-1 ps-5 text-sm wrap-anywhere">
        {deleteTargets.map((brand) => <li key={brand.id}>{brand.name || 'แบรนด์ ' + brand.id}</li>)}
      </ul>
    </ConfirmDialog>}
  </section>;
}
