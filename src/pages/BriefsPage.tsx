import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChevronDown, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post, type User } from '../api';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { Loading } from '../components/Loading';
import { Select } from '../components/Select';
import { Toast } from '../components/Toast';
import { BriefDetail } from '../features/briefs/BriefDetail';
import { briefStage, briefStep, filterChoices, inFilter, noBrand, type Brief, type BriefFilter, type BriefList, type BriefSummary } from '../features/briefs/brief';
import { dueText, itemPath, road, type Step } from '../features/content/content';
import { DayTile, StepText } from '../features/content/Progress';
import { errorMessage } from '../lib/presentation';
import '../styles/retro-library.css';
import '../styles/content.css';
import '../styles/briefs.css';
import '../styles/sight-look.css';
import '../styles/flow.css';

const everyBrief: BriefFilter = { brand: '', kol: '' };
type Job = { brief: BriefSummary; step: Step };

function BriefRow({ brief, step, onOpen }: Job & { onOpen: (id: number) => void }) {
  const stage = briefStage(brief);
  const due = step.turn === 'done' ? '' : brief.draft_due && stage < 3 ? dueText('ส่งดราฟต์', brief.draft_due) : brief.post_at ? dueText('โพสต์', brief.post_at) : '';
  // The campaign is the way in for the keyboard; the rest of the row is only a bigger target for the mouse.
  return <tr onClick={(event) => { if (!(event.target as Element).closest('a')) onOpen(brief.id); }}>
    <td><DayTile date={brief.post_at} /></td>
    <th scope="row"><Link to={`/briefs?id=${brief.id}`}>{brief.campaign || 'ยังไม่ตั้งชื่อแคมเปญ'}</Link></th>
    <td data-label="Brand">{brief.brands.join(', ') || <span className="brief-table__none">ยังไม่ระบุ</span>}</td>
    <td data-label="KOL">{brief.kol}</td>
    <td data-label="สินค้า">{brief.main_product || <span className="brief-table__none">ยังไม่ระบุ</span>}</td>
    <td data-label="แพลตฟอร์ม">{brief.platforms.join(', ') || <span className="brief-table__none">ยังไม่ระบุ</span>}</td>
    <td data-label="สถานะ"><div><StepText step={step} /><small>{[`ขั้น ${stage + 1}/${road.length} ${road[stage]}`, due].filter(Boolean).join(' · ')}</small></div></td>
    <td>{brief.item && <Link className="btn" to={itemPath(brief.item)} title="เปิดงานในปฏิทิน" aria-label={`เปิดงาน ${brief.campaign} ในปฏิทิน`}><CalendarDays size={18} aria-hidden="true" /></Link>}</td>
  </tr>;
}

function BriefTable({ jobs, filter, setFilter, onOpen }: { jobs: Job[]; filter: BriefFilter; setFilter: (filter: BriefFilter) => void; onOpen: (id: number) => void }) {
  const [doneOpen, setDoneOpen] = useState(false);
  const { brands, kols, unbranded } = filterChoices(jobs.map(({ brief }) => brief));
  const filtering = !!(filter.brand || filter.kol);
  const shown = jobs.filter(({ brief }) => inFilter(brief, filter));
  const groups = ([['me', 'ถึงตาคุณ'], ['wait', 'รอคนอื่น'], ['done', 'โพสต์แล้ว']] as const)
    .map(([turn, title]) => ({ turn, title, rows: shown.filter(({ step }) => step.turn === turn) })).filter(({ rows }) => rows.length);
  return <>
    <div className="brief-filter">
      <label htmlFor="brief-brand"><span>Brand</span><Select id="brief-brand" value={filter.brand} onChange={(event) => setFilter({ ...filter, brand: event.target.value })}>
        <option value="">ทุกแบรนด์</option>{brands.map((name) => <option key={name} value={name}>{name}</option>)}{unbranded && <option value={noBrand}>ยังไม่ระบุ</option>}</Select></label>
      <label htmlFor="brief-kol"><span>KOL</span><Select id="brief-kol" value={filter.kol} onChange={(event) => setFilter({ ...filter, kol: event.target.value })}>
        <option value="">KOL ทุกคน</option>{kols.map((name) => <option key={name} value={name}>{name}</option>)}</Select></label>
      {filtering && <button type="button" className="link-button" onClick={() => setFilter(everyBrief)}>ล้างตัวกรอง</button>}
      <p role="status">{filtering ? `พบ ${shown.length} จาก ${jobs.length} บรีฟ` : `${jobs.length} บรีฟ`}</p>
    </div>
    {!shown.length ? <p className="content__empty">ไม่มีบรีฟที่ตรงกับตัวกรองนี้</p> : <table className="brief-table">
      <caption className="sr-only">บรีฟ KOL แบ่งตามว่าถึงตาใคร</caption>
      <thead><tr>{['โพสต์', 'แคมเปญ', 'Brand', 'KOL', 'สินค้า', 'แพลตฟอร์ม', 'สถานะ'].map((name) => <th key={name} scope="col">{name}</th>)}<th scope="col"><span className="sr-only">ปฏิทิน</span></th></tr></thead>
      {groups.map(({ turn, title, rows }) => {
        // Posted work stays folded until it is asked for, by its heading or by a filter.
        const open = turn !== 'done' || doneOpen || filtering;
        return <tbody key={turn} data-turn={turn}>
          <tr className="brief-table__group"><th scope="rowgroup" colSpan={8}>{turn === 'done' && !filtering
            ? <button type="button" aria-expanded={open} onClick={() => setDoneOpen(!open)}><ChevronDown size={18} aria-hidden="true" />{title} <span>{rows.length}</span></button>
            : <>{title} <span>{rows.length}</span></>}</th></tr>
          {open && rows.map((job) => <BriefRow key={job.brief.id} {...job} onOpen={onOpen} />)}
        </tbody>;
      })}
    </table>}
  </>;
}

export function BriefsPage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get('id')) || undefined;
  const [list, setList] = useState<BriefList>();
  const [failure, setFailure] = useState('');
  const [filter, setFilter] = useState(everyBrief); // kept here so it is still set after reading a brief
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const allowed = user.operator;

  const load = useCallback(() => api<BriefList>('content/briefs/').then((result) => { setList(result); setFailure(''); }, (reason) => setFailure(errorMessage(reason))), []);
  useEffect(() => {
    if (!allowed || id) return;
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 10000);
    return () => window.clearInterval(timer);
  }, [allowed, id, load]);

  async function create(form: HTMLFormElement) {
    const [link, campaign] = ['kol_url', 'campaign'].map((name) => String(new FormData(form).get(name) ?? '').trim());
    if (!link) return setError('วางลิงก์โปรไฟล์ KOL');
    if (!campaign) return setError('ใส่ชื่อแคมเปญ');
    setBusy(true);
    setError('');
    try { const brief = await post<Brief>('content/briefs/', { kol_url: link, campaign }); setCreating(false); setParams({ id: String(brief.id) }); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  const jobs = (list?.briefs ?? []).map((brief) => ({ brief, step: briefStep(brief, user) })).sort((a, b) => (a.brief.post_at || '9').localeCompare(b.brief.post_at || '9'));
  return <div className="home-wrap run-page content briefs sight-look">
    {allowed && id ? <BriefDetail key={id} id={id} user={user} onBack={() => setParams({})} onDone={setNotice} /> : <>
      <header className="flow-head"><div><h1>บรีฟ KOL</h1>
        <p>เขียนบรีฟ ส่งให้ KOL แล้วติดตามงานจนโพสต์</p></div>
        {user.operator && <button type="button" className="btn btn--primary" disabled={!list} onClick={() => { setError(''); setCreating(true); }}><Plus size={16} aria-hidden="true" />สร้างบรีฟ</button>}
      </header>
      {!allowed ? <p className="content__empty">หน้านี้สำหรับผู้ดูแล ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลหลักตั้งบัญชีของคุณเป็นผู้ดูแล</p> : <>
        {failure && <div className="content__failure"><Alert className="mb-0">โหลดบรีฟไม่สำเร็จ: {failure}</Alert><button type="button" className="btn" onClick={() => void load()}>ลองอีกครั้ง</button></div>}
        {!list && !failure && <Loading label="กำลังโหลดบรีฟ" />}
        {list && !list.briefs.length && <p className="content__empty">{'ยังไม่มีบรีฟ กด "สร้างบรีฟ" เพื่อเริ่มงานแรก'}</p>}
        {!!jobs.length && <BriefTable jobs={jobs} filter={filter} setFilter={setFilter} onOpen={(brief) => setParams({ id: String(brief) })} />}
      </>}
    </>}
    {creating && <FormDialog title="สร้างบรีฟ" submitLabel="สร้างบรีฟ" busyLabel="กำลังสร้าง…" busy={busy} onClose={() => setCreating(false)} onSubmit={(form) => void create(form)}>
      <div className="sv-form__field"><label htmlFor="brief-new-kol">ลิงก์โปรไฟล์ KOL</label>
        <input id="brief-new-kol" name="kol_url" className="input" inputMode="url" autoComplete="off" maxLength={300} placeholder="https://www.tiktok.com/@ชื่อ" aria-describedby="brief-new-kol-hint" onChange={() => setError('')} />
        <p id="brief-new-kol-hint">ใช้ได้กับ TikTok, Instagram, Facebook, YouTube และ X</p></div>
      <div className="sv-form__field"><label htmlFor="brief-new-campaign">แคมเปญ</label><input id="brief-new-campaign" name="campaign" className="input" maxLength={150} /></div>
      {error && <p role="alert" className="content-error">{error}</p>}
    </FormDialog>}
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}
