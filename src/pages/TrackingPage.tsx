import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft, ChartNoAxesCombined, ChevronDown, ChevronUp, Maximize2, Search, Video, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post } from '../api';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Toast } from '../components/Toast';
import { controlStyles, panelStyles } from '../components/uiStyles';
import { errorMessage } from '../lib/presentation';
import { AddTrackedPostForm } from '../features/tracking/AddTrackedPostForm';
import { GrowthChart, MetricPicker } from '../features/tracking/GrowthChart';
import { KolPerformanceSummary } from '../features/tracking/KolPerformanceSummary';
import { PostDetails } from '../features/tracking/PostDetails';
import { TeamLessons } from '../features/tracking/TeamLessons';
import { TrackedPostCard } from '../features/tracking/TrackedPostCard';
import { TrackingOverview } from '../features/tracking/TrackingOverview';
import { TrackingStatus } from '../features/tracking/TrackingStatus';
import { colors, feedbackDue, metrics, postTitle } from '../features/tracking/tracking';
import type { Alignment, Metric, TrackedPost, TrackingData } from '../features/tracking/tracking';
import '../styles/retro-tracking.css';
import { Select } from '../components/Select';

function PreviewDrawer({ children, onClose, opener }: { children: ReactNode; onClose: () => void; opener: HTMLElement | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    const handleKeyDown = (event: KeyboardEvent) => {
      // A confirmation opened above the drawer takes Escape first.
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        closeRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      dialog.close();
      window.requestAnimationFrame(() => { if (opener?.isConnected) opener.focus(); });
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="preview-title" onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="track-drawer fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full max-w-[650px] overflow-y-auto border-l border-line bg-paper p-0 text-ink shadow-xl backdrop:bg-rail/60">
    {children}
  </dialog>;
}

export function TrackingPage({ operator }: { operator: boolean }) {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<TrackingData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(() => params.has('report'));
  const [onlyDue, setOnlyDue] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<TrackedPost | null>(null);
  const [sortMode, setSortMode] = useState<'default' | 'growth'>('default');
  const [metric, setMetric] = useState<Metric>('views');
  const [alignment, setAlignment] = useState<Alignment>('date');
  const [hidden, setHidden] = useState<number[]>([]);
  const previewOpener = useRef<HTMLAnchorElement | null>(null);
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      const result = await api<TrackingData>('tracking/posts/');
      if (sequence === loadSequence.current) {
        setData(result);
        setLoadError('');
      }
    } catch (failure) { if (sequence === loadSequence.current) setLoadError(errorMessage(failure)); }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  function closeAdd() {
    setShowAdd(false);
    if (params.has('report')) setParams({}, { replace: true });
  }

  async function addLink(input: {
    url: string; kolName: string; sourceClipId: string; baselineObservationId: string;
    sourceReportId: string; recommendation: string; adaptation: string;
  }) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await post<TrackedPost>('tracking/posts/add/', {
        url: input.url, kol_name: input.kolName,
        source_clip_id: input.sourceClipId || null,
        baseline_observation_id: input.baselineObservationId || null,
        source_summary_job_id: input.sourceReportId || null,
        recommendation: input.recommendation, adaptation: input.adaptation,
      });
      closeAdd();
      setNotice('เพิ่มโพสต์แล้ว ระบบจะเริ่มเก็บข้อมูลเมื่อเครื่องติดตามพร้อม');
      await load();
    } catch (failure) { setActionError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function setActive(item: TrackedPost) {
    setBusy(true);
    setActionError('');
    setNotice('');
    // Show the new state at once; reloading puts the real one back if the server refused.
    setData((current) => current && { ...current, posts: current.posts.map((entry) => entry.id === item.id ? { ...entry, active: !item.active } : entry) });
    try {
      await post(`tracking/posts/${item.id}/active/`, { active: !item.active });
      await load();
    } catch (failure) { setActionError(errorMessage(failure)); await load(); }
    finally { setBusy(false); }
  }

  async function deletePost(item: TrackedPost) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await api<void>(`tracking/posts/${item.id}/`, { method: 'DELETE' });
      setData((current) => current && { ...current, posts: current.posts.filter((post) => post.id !== item.id) });
      setParams({});
      setNotice('ลบคลิปและประวัติการติดตามแล้ว');
      await load();
    } catch (failure) { setActionError(errorMessage(failure)); }
    finally { setBusy(false); setRemoving(null); }
  }

  const posts = data?.posts ?? [];
  const postParam = params.get('post');
  const previewParam = params.get('preview');
  const detail = posts.find((item) => String(item.id) === postParam);
  const preview = posts.find((item) => String(item.id) === previewParam);
  const comparing = !postParam && params.get('compare') === '1';
  const gallery = !postParam && !comparing;
  const selected = comparing ? posts.filter((item) => !hidden.includes(item.id)) : detail ? [detail] : [];
  const postColors = new Map(posts.map((item, index) => [item.id, colors[index % colors.length]]));
  const label = metrics.find((item) => item.key === metric)?.label;
  const query = search.trim().toLocaleLowerCase();
  const due = posts.filter((item) => feedbackDue(item));
  const filtered = (onlyDue && due.length ? due : posts).filter((item) => `${item.title} ${item.url} ${item.video_id} ${item.kol_name}`.toLocaleLowerCase().includes(query));
  const orderedPosts = sortMode === 'growth'
    ? filtered.map((item, index) => {
      const current = item.snapshots.at(-1)?.views;
      const previous = item.snapshots.at(-2)?.views;
      return { item, index, increase: current != null && previous != null ? current - previous : null };
    }).sort((a, b) => {
      if (a.increase == null) return b.increase == null ? a.index - b.index : 1;
      if (b.increase == null) return -1;
      return b.increase - a.increase || a.index - b.index;
    }).map(({ item }) => item)
    : filtered;
  const previewPosts = preview && orderedPosts.some((item) => item.id === preview.id) ? orderedPosts : posts;
  const previewIndex = previewPosts.findIndex((item) => item.id === preview?.id);
  return <div className="track-page home-wrap">
    <header className="track-head">
      <div className="track-head__copy"><h1>{gallery ? 'คลิปที่ติดตาม' : comparing ? 'เปรียบเทียบคลิป' : 'รายละเอียดคลิป'}</h1>
        <p>{gallery ? 'ดูว่าคลิปไหนไปได้ดี คลิปไหนถึงเวลาบันทึกผล' : comparing ? 'เปรียบเทียบยอดที่เก็บได้จริงของหลายคลิป' : 'ดูคลิปและผลในแต่ละช่วงที่เก็บได้จริง'}</p></div>
      <div className="track-head__actions">
        {!gallery && <Button onClick={() => setParams({})}><ArrowLeft aria-hidden="true" className="h-4 w-4" /> กลับไปคลังคลิป</Button>}
        {gallery && posts.length > 0 && <Button onClick={() => setParams({ compare: '1' })}><ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" /> เปรียบเทียบคลิป</Button>}
        {gallery && operator && <Button variant="primary" onClick={() => setShowAdd(true)}>เพิ่มลิงก์โพสต์</Button>}
      </div>
    </header>
    {loadError && <Alert>โหลดข้อมูลติดตามไม่สำเร็จ: {loadError}{data && ' · กำลังแสดงข้อมูลเดิม'}</Alert>}
    {actionError && <Alert>{actionError}</Alert>}
    <Toast message={notice} onClose={() => setNotice('')} />
    <ConfirmDialog open={!!removing} title="ลบคลิปออกจากการติดตาม?"
      description={removing ? `ลบ "${postTitle(removing)}" และประวัติยอดทั้งหมดถาวร กู้คืนไม่ได้ การลบนี้ไม่ลบคลิปจาก TikTok` : ''}
      cancelLabel="ไม่ลบ" confirmLabel="ลบถาวร" pendingLabel="กำลังลบ" pending={busy}
      onClose={() => setRemoving(null)} onConfirm={() => { if (removing) void deletePost(removing); }} />
    <TrackingStatus online={Boolean(data?.worker_online && !loadError)} unavailable={Boolean(loadError)} loading={!data && !loadError} />
    {gallery && data && <TrackingOverview posts={posts} />}
    {gallery && due.length > 0 && <div role="status" className="track-notice flex flex-wrap items-center justify-between gap-3">
      <p><strong>{due.length} คลิปครบ 48 ชั่วโมงแล้ว ยังไม่มี feedback</strong><br />เปิดคลิปเพื่อบันทึกว่าได้ผลไหมและจะลองอะไรต่อ</p>
      <Button aria-pressed={onlyDue} onClick={() => setOnlyDue((value) => !value)}>{onlyDue ? 'แสดงทุกคลิป' : 'ดูเฉพาะที่รอ feedback'}</Button>
    </div>}
    {gallery && showAdd && operator && <AddTrackedPostForm busy={busy} canSubmit={Boolean(data) && !loadError}
      onCancel={closeAdd} initialReportId={params.get('report') ?? ''} onSubmit={addLink} />}

    {gallery && <section className="track-list" aria-labelledby="tracking-list">
      <div className="track-list__head">
        <div><h2 id="tracking-list">คลิปทั้งหมด <span className="text-muted">{data ? `(${filtered.length}${query || onlyDue ? ` จาก ${posts.length}` : ''})` : ''}</span></h2>
          <p className="mt-1 text-sm text-muted">กดที่คลิปเพื่อดูกราฟและบันทึก feedback แสดงสูงสุด 100 โพสต์ล่าสุด</p></div>
        <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
          <label className="block w-full sm:w-44">
            <span className="mb-1 block text-xs font-semibold text-muted">เรียงตาม</span>
            <Select value={sortMode} onChange={(event) => setSortMode(event.target.value === 'growth' ? 'growth' : 'default')}
              className={`${controlStyles} w-full text-sm`}>
              <option value="default">ลำดับเดิม</option>
              <option value="growth">วิวเพิ่มรอบล่าสุด</option>
            </Select>
          </label>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">ค้นหาคลิปหรือลิงก์</span>
            <Search aria-hidden="true" className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-muted" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาคลิปหรือลิงก์" className={`${controlStyles} w-full pl-9 text-sm`} />
          </label>
        </div>
      </div>
      {!data ? <p className="text-sm text-muted">{loadError ? 'ไม่สามารถโหลดข้อมูลได้' : 'กำลังโหลด…'}</p>
        : posts.length === 0 ? <div className={`${panelStyles} border-dashed p-8 text-center text-sm text-muted`}>
          <Video aria-hidden="true" className="mx-auto mb-2 h-7 w-7" />
          <p className="font-semibold text-ink">ยังไม่มีโพสต์ที่ติดตาม</p>
          <p className="mt-1">{operator ? 'เพิ่มลิงก์ TikTok เพื่อเริ่มติดตาม' : 'ผู้ดูแลสามารถเพิ่มลิงก์เพื่อเริ่มติดตามได้'}</p>
        </div> : filtered.length === 0 ? <p className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">ไม่พบคลิปที่ตรงกับคำค้นหา</p>
          : <ul className="tk-wall" aria-label="คลิปที่ติดตาม">
            {orderedPosts.map((item) => <TrackedPostCard key={item.id} item={item}
              onOpen={(element) => { previewOpener.current = element; }} />)}
          </ul>}
      {posts.length > 0 && <p className="mt-3 text-xs leading-5 text-muted">ยอดวิวคือยอดล่าสุดที่ระบบเก็บได้จริง หากภาพไม่แสดงให้กด “เปิดบน TikTok”</p>}
    </section>}

    {gallery && <TeamLessons posts={posts} />}
    {gallery && data && <KolPerformanceSummary posts={posts} />}

    {postParam && !detail && <div className={`${panelStyles} p-6 text-sm text-muted`} role="status">
      {!data ? loadError ? 'ไม่สามารถโหลดรายละเอียดคลิปได้' : 'กำลังโหลดรายละเอียดคลิป…' : 'ไม่พบคลิปนี้ในรายการ 100 โพสต์ล่าสุด'}
    </div>}

    {previewParam && gallery && <PreviewDrawer onClose={() => setParams({})} opener={previewOpener.current}>
      <div className="track-drawer__head sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper p-4">
        <div className="flex items-center gap-1">
          <Button aria-label="ปิดหน้าตัวอย่าง" onClick={() => setParams({})}><X aria-hidden="true" className="h-4 w-4" /></Button>
          {preview && <><Button aria-label="คลิปก่อนหน้า" disabled={previewIndex <= 0} onClick={() => setParams({ preview: String(previewPosts[previewIndex - 1].id) })}><ChevronUp aria-hidden="true" className="h-4 w-4" /></Button>
            <Button aria-label="คลิปถัดไป" disabled={previewIndex < 0 || previewIndex >= previewPosts.length - 1} onClick={() => setParams({ preview: String(previewPosts[previewIndex + 1].id) })}><ChevronDown aria-hidden="true" className="h-4 w-4" /></Button>
            <span className="ml-1 text-xs text-muted">{previewIndex + 1} จาก {previewPosts.length}</span></>}
        </div>
        {preview && <Link to={`?post=${preview.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-link hover:underline">
          <Maximize2 aria-hidden="true" className="h-4 w-4" /> เปิดหน้าเต็ม</Link>}
      </div>
      {actionError && <div className="px-5 pt-4"><Alert>{actionError}</Alert></div>}
      {loadError && <div className="px-5 pt-4"><Alert>โหลดข้อมูลติดตามไม่สำเร็จ: {loadError} · กำลังแสดงข้อมูลเดิม</Alert></div>}
      {preview ? <PostDetails item={preview} compact operator={operator} busy={busy} loadError={loadError}
        metric={metric} setMetric={setMetric} color={postColors.get(preview.id) ?? colors[0]}
        onFeedbackSaved={() => void load()}
        onActive={(item) => void setActive(item)} onDelete={setRemoving}
        onCompare={posts.length > 1 ? () => setParams({ compare: '1' }) : undefined} />
        : <div id="preview-title" className="p-5 text-sm text-muted" role="status">{!data ? 'กำลังโหลดรายละเอียดคลิป…' : 'ไม่พบคลิปนี้ในรายการ 100 โพสต์ล่าสุด'}</div>}
    </PreviewDrawer>}

    {detail && <section className={`${panelStyles} track-panel shadow-sm`} aria-labelledby="detail-heading">
      <PostDetails item={detail} compact={false} operator={operator} busy={busy} loadError={loadError}
        metric={metric} setMetric={setMetric} color={postColors.get(detail.id) ?? colors[0]}
        onFeedbackSaved={() => void load()}
        onActive={(item) => void setActive(item)} onDelete={setRemoving}
        onCompare={posts.length > 1 ? () => setParams({ compare: '1' }) : undefined} />
    </section>}

    {comparing && <section className={`${panelStyles} track-panel shadow-sm`} aria-labelledby="growth-heading">
      <div className="border-b border-line p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-wide text-link">GROWTH OVER TIME</p>
        <h2 id="growth-heading" className="mt-1 text-lg font-semibold">เปรียบเทียบการเติบโต</h2>
        <p className="mt-1 text-sm text-muted">เลือกคลิปและตัวชี้วัด เพื่อดูการเติบโตจากจุดที่เก็บได้จริง</p>
      </div>
      <div className="flex flex-wrap gap-5 border-b border-line bg-canvas/70 px-5 py-4">
        <div><p className="mb-2 text-xs font-semibold text-muted">ตัวชี้วัด</p><MetricPicker metric={metric} onChange={setMetric} name="tracking-metric" /></div>
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted">เรียงตาม</legend><div className="flex flex-wrap gap-1">
          {([{ key: 'date', label: 'วันที่เก็บผล' }, { key: 'age', label: 'อายุคลิป' }] as const).map((item) =>
            <label key={item.key} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline-2 ${alignment === item.key ? 'bg-rail text-rail-ink' : 'bg-paper text-muted'}`}>
              <input type="radio" name="tracking-alignment" checked={alignment === item.key} onChange={() => setAlignment(item.key)} className="sr-only" />{item.label}</label>)}
        </div></fieldset>
      </div>
        <div className="grid gap-6 p-5 sm:p-6">
         <div className="min-w-0">
          {comparing && <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="เลือกโพสต์บนกราฟ">
            {posts.map((item) => <label key={item.id} className="flex max-w-full cursor-pointer items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-sm font-semibold">
            <input type="checkbox" checked={!hidden.includes(item.id)} onChange={(event) => setHidden((current) =>
              event.target.checked ? current.filter((id) => id !== item.id) : [...current, item.id])} />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: postColors.get(item.id) }} aria-hidden="true" />
              <span className="max-w-48 truncate">{item.title || item.video_id}</span>
          </label>)}
        </div>}
        <p className="mb-3 text-sm font-semibold">{label} · {alignment === 'date' ? 'ตามเวลาที่เก็บผล' : 'นับจากเวลาเผยแพร่'}</p>
          <GrowthChart posts={selected} metric={metric} alignment={alignment} postColors={postColors} />
          <p className="mt-3 text-xs leading-5 text-muted">แต่ละจุดคือเวลาที่เก็บจริง ข้อมูลที่ขาดไม่ใช่ศูนย์ · แสดงประวัติล่าสุดไม่เกิน 500 ครั้งต่อโพสต์ ตัวเลขจาก TikTok อาจถูกปัดเศษ</p>
         </div>
      </div>
    </section>}

    <p className="track-footnote">feedback ของคลิปที่เชื่อมกับรายงาน จะถูกส่งให้ AI อ่านเมื่อสร้างรายงานแบรนด์ครั้งถัดไป <Link to="/brand-summary" className="font-semibold text-link hover:underline">ไปดูรายงานแบรนด์</Link></p>
  </div>;
}
