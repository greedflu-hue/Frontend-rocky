import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post, type User } from '../api';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { Loading } from '../components/Loading';
import { Select } from '../components/Select';
import { Toast } from '../components/Toast';
import { BriefDetail } from '../features/briefs/BriefDetail';
import { briefStage, briefStep, type Brief, type BriefList, type BriefSummary } from '../features/briefs/brief';
import { dueText, itemPath, type Step } from '../features/content/content';
import { DayTile, RoadLine, StepText } from '../features/content/Progress';
import { errorMessage } from '../lib/presentation';
import '../styles/retro-library.css';
import '../styles/content.css';
import '../styles/briefs.css';
import '../styles/sight-look.css';
import '../styles/flow.css';

function BriefRow({ brief, step, showKol }: { brief: BriefSummary; step: Step; showKol: boolean }) {
  const stage = briefStage(brief);
  const due = step.turn === 'done' ? '' : brief.draft_due && stage < 3 ? dueText('ส่งดราฟต์', brief.draft_due) : brief.post_at ? dueText('โพสต์', brief.post_at) : '';
  return <li className="brief-row"><DayTile date={brief.post_at} />
    <div><Link to={`/briefs?id=${brief.id}`}>{brief.campaign || 'ยังไม่ตั้งชื่อแคมเปญ'}</Link><small>{[showKol ? brief.kol : '', brief.main_product, brief.platforms.join(' + ')].filter(Boolean).join(' · ')}</small></div>
    <div className="brief-row__step"><StepText step={step} />{due && <small>{due}</small>}</div>
    <RoadLine at={stage} from={0} />
    {brief.item ? <Link className="btn" to={itemPath(brief.item)} aria-label={`เปิดงาน ${brief.campaign} ในปฏิทิน`}><CalendarDays size={16} aria-hidden="true" />ปฏิทิน</Link> : <span />}</li>;
}

export function BriefsPage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get('id')) || undefined;
  const [list, setList] = useState<BriefList>();
  const [failure, setFailure] = useState('');
  const [creating, setCreating] = useState(false);
  const [kol, setKol] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const allowed = user.operator || user.creator;

  const load = useCallback(() => api<BriefList>('content/briefs/').then((result) => { setList(result); setFailure(''); }, (reason) => setFailure(errorMessage(reason))), []);
  useEffect(() => {
    if (!allowed || id) return;
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 10000);
    return () => window.clearInterval(timer);
  }, [allowed, id, load]);

  async function create(form: HTMLFormElement) {
    const campaign = String(new FormData(form).get('campaign') ?? '').trim();
    if (!kol) return setError('เลือก KOL');
    if (!campaign) return setError('ใส่ชื่อแคมเปญ');
    setBusy(true);
    setError('');
    try { const brief = await post<Brief>('content/briefs/', { kol: Number(kol), campaign }); setCreating(false); setParams({ id: String(brief.id) }); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }

  const jobs = (list?.briefs ?? []).map((brief) => ({ brief, step: briefStep(brief, user) })).sort((a, b) => (a.brief.post_at || '9').localeCompare(b.brief.post_at || '9'));
  const by = (turn: Step['turn']) => jobs.filter(({ step }) => step.turn === turn);
  const rows = (group: typeof jobs) => <ul className="brief-rows">{group.map(({ brief, step }) => <BriefRow key={brief.id} brief={brief} step={step} showKol={user.operator} />)}</ul>;
  return <div className="home-wrap run-page content briefs sight-look">
    {allowed && id ? <BriefDetail key={id} id={id} user={user} onBack={() => setParams({})} onDone={setNotice} /> : <>
      <header className="flow-head"><div><h1>บรีฟ KOL</h1>
        <p>{user.operator ? 'เขียนบรีฟ ส่งให้ KOL แล้วติดตามงานจนโพสต์' : 'งานที่ผู้ดูแลส่งให้คุณ อ่านบรีฟแล้วกดรับงาน'}</p></div>
        {user.operator && <button type="button" className="btn btn--primary" disabled={!list} onClick={() => { setKol(''); setError(''); setCreating(true); }}><Plus size={16} aria-hidden="true" />สร้างบรีฟ</button>}
      </header>
      {!allowed ? <p className="content__empty">หน้านี้สำหรับ KOL และผู้ดูแล ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลหลักตั้งบัญชีของคุณเป็น creator</p> : <>
        {failure && <div className="content__failure"><Alert className="mb-0">โหลดบรีฟไม่สำเร็จ: {failure}</Alert><button type="button" className="btn" onClick={() => void load()}>ลองอีกครั้ง</button></div>}
        {!list && !failure && <Loading label="กำลังโหลดบรีฟ" />}
        {list && !list.briefs.length && <p className="content__empty">{user.operator ? 'ยังไม่มีบรีฟ กด "สร้างบรีฟ" เพื่อเริ่มงานแรก' : 'ยังไม่มีบรีฟส่งถึงคุณ'}</p>}
        {!!by('me').length && <section className="brief-group" data-turn="me"><h2>ถึงตาคุณ <span>{by('me').length}</span></h2>{rows(by('me'))}</section>}
        {!!by('wait').length && <section className="brief-group"><h2>รอคนอื่น <span>{by('wait').length}</span></h2>{rows(by('wait'))}</section>}
        {!!by('done').length && <details className="brief-group"><summary><h2>โพสต์แล้ว <span>{by('done').length}</span></h2></summary>{rows(by('done'))}</details>}
      </>}
    </>}
    {creating && <FormDialog title="สร้างบรีฟ" submitLabel="สร้างบรีฟ" busyLabel="กำลังสร้าง…" busy={busy} onClose={() => setCreating(false)} onSubmit={(form) => void create(form)}>
      <div className="sv-form__field"><label htmlFor="brief-new-campaign">แคมเปญ</label><input id="brief-new-campaign" name="campaign" className="input" maxLength={150} /></div>
      <div className="sv-form__field"><label htmlFor="brief-new-kol">KOL</label><Select id="brief-new-kol" value={kol} onChange={(event) => setKol(event.target.value)}>
        <option value="">เลือก KOL</option>{list?.kols.map((entry) => <option key={entry.id} value={entry.id}>{entry.username}</option>)}</Select>
        {!list?.kols.length && <p>ยังไม่มีบัญชี KOL ให้ตั้งบัญชีเป็น creator ในหน้าจัดการสมาชิกก่อน</p>}</div>
      {error && <p role="alert" className="content-error">{error}</p>}
    </FormDialog>}
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}
