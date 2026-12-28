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
import { MoneySummary } from '../features/tracking/MoneySummary';
import { PostDetails } from '../features/tracking/PostDetails';
import { TeamLessons } from '../features/tracking/TeamLessons';
import { TrackedPostCard } from '../features/tracking/TrackedPostCard';
import { TrackingOverview } from '../features/tracking/TrackingOverview';
import { TrackingStatus } from '../features/tracking/TrackingStatus';
import { colors, feedbackDue, fromSource, metrics, platformName, postTitle, startingClips, teamTools, toggleClip } from '../features/tracking/tracking';
import type { Alignment, Metric, Source, TrackedPost, TrackingData } from '../features/tracking/tracking';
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
  const [source, setSource] = useState<Source>('all');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<TrackedPost | null>(null);
  const [sortMode, setSortMode] = useState<'default' | 'growth'>('default');
  const [metric, setMetric] = useState<Metric>('views');
  const [alignment, setAlignment] = useState<Alignment>('date');
  const [slots, setSlots] = useState<(number | null)[] | null>(null);
  const previewOpener = useRef<HTMLAnchorElement | null>(null);
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      const result = await api<TrackingData>('jsw/tracking/posts/');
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
    url: string; account: string; kolName: string; sourceClipId: string; baselineObservationId: string;
    sourceReportId: string; recommendation: string; adaptation: string;
  }) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await post<TrackedPost>('jsw/tracking/posts/add/', {
        url: input.url, account: input.account, kol_name: input.kolName,
        source_clip_id: input.sourceClipId || null,
        baseline_observation_id: input.baselineObservationId || null,
        source_summary_job_id: input.sourceReportId || null,
        recommendation: input.recommendation, adaptation: input.adaptation,
      });
      closeAdd();
      setNotice('เพิ่มคลิปแล้ว ระบบจะเก็บยอดรอบแรกให้เอง');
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
      await post(`jsw/tracking/posts/${item.id}/active/`, { active: !item.active });
      await load();
    } catch (failure) { setActionError(errorMessage(failure)); await load(); }
    finally { setBusy(false); }
  }

  async function deletePost(item: TrackedPost) {
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await api<void>(`jsw/tracking/posts/${item.id}/`, { method: 'DELETE' });
      setData((current) => current && { ...current, posts: current.posts.filter((post) => post.id !== item.id) });
      setParams({});
      setNotice('ลบคลิปและประวัติการติดตามแล้ว');
      await load();
    } catch (failure) { setActionError(errorMessage(failure)); }
    finally { setBusy(false); setRemoving(null); }
  }

  const posts = data?.posts ?? [];
  const campaigns = [...new Set(posts.map((item) => item.campaign).filter(Boolean))].sort();
  const postParam = params.get('post');
  const previewParam = params.get('preview');
  const detail = posts.find((item) => String(item.id) === postParam);
  const preview = posts.find((item) => String(item.id) === previewParam);
  const comparing = teamTools && !postParam && params.get('compare') === '1';
  const gallery = !postParam && !comparing;
  // A clip deleted by a teammate gives its place back.
  const comparedIds = (slots ?? startingClips(posts)).map((id) => posts.some((item) => item.id === id) ? id : null);
  const compared = posts.filter((item) => comparedIds.includes(item.id));
  const compareColors = new Map(compared.map((item) => [item.id, colors[comparedIds.indexOf(item.id)]]));
  const compareFrom = (id?: number) => { setSlots(startingClips(posts, id)); setParams({ compare: '1' }); };
  const label = metrics.find((item) => item.key === metric)?.label;
  // Opened by its address: fix the starting clips once, or each refresh could swap clips and colours.
  useEffect(() => { if (comparing && data && !slots) setSlots(startingClips(data.posts)); }, [comparing, data, slots]);
  const undated = alignment === 'age' ? compared.filter((item) => !item.published_at).length : 0;
  const query = search.trim().toLocaleLowerCase();
  const due = teamTools ? posts.filter((item) => feedbackDue(item)) : [];
  const filtered = (onlyDue && due.length ? due : posts).filter((item) => fromSource(item, source) && `${item.title} ${item.url} ${item.video_id} ${platformName(item)} ${item.page_name} ${item.kol_name} ${item.campaign}`.toLocaleLowerCase().includes(query));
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
        <p>{gallery ? 'ดูว่าคลิปไหนไปได้ดี' : comparing ? `เลือกได้ครั้งละไม่เกิน ${colors.length} คลิป` : 'ดูการเติบโตและประวัติยอดของคลิป'}</p></div>
      <div className="track-head__actions">
        {!gallery && <Button onClick={() => setParams({})}><ArrowLeft aria-hidden="true" className="h-4 w-4" /> กลับไปคลิปที่ติดตาม</Button>}
        {teamTools && gallery && posts.length > 1 && <Button onClick={() => compareFrom()}><ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" /> เปรียบเทียบคลิป</Button>}
        {gallery && operator && <Button variant="primary" onClick={() => setShowAdd(true)}>เพิ่มคลิป</Button>}
      </div>
    </header>
    {loadError && <Alert>โหลดข้อมูลติดตามไม่สำเร็จ: {loadError}{data && ' · กำลังแสดงข้อมูลเดิม'}</Alert>}
    {actionError && <Alert>{actionError}</Alert>}
    <Toast message={notice} onClose={() => setNotice('')} />
    <ConfirmDialog open={!!removing} title="ลบคลิปออกจากการติดตาม?"
      description={removing ? `ลบ "${postTitle(removing)}" และประวัติยอดทั้งหมดถาวร กู้คืนไม่ได้ การลบนี้ไม่ลบโพสต์จาก ${platformName(removing)}` : ''}
      cancelLabel="ไม่ลบ" confirmLabel="ลบถาวร" pendingLabel="กำลังลบ" pending={busy}
      onClose={() => setRemoving(null)} onConfirm={() => { if (removing) void deletePost(removing); }} />
    <TrackingStatus online={Boolean(data?.worker_online && !loadError)} unavailable={Boolean(loadError)} loading={!data && !loadError} />
    {gallery && data && <TrackingOverview posts={posts} />}
    {gallery && due.length > 0 && <div role="status" className="track-notice flex flex-wrap items-center justify-between gap-3">
      <p><strong>{due.length} คลิปครบ 48 ชั่วโมงแล้ว ยังไม่มี feedback</strong><br />เปิดคลิปเพื่อบันทึกว่าได้ผลไหมและจะลองอะไรต่อ</p>
      <Button aria-pressed={onlyDue} onClick={() => { setOnlyDue((value) => !value); setSource('all'); }}>{onlyDue ? 'แสดงทุกคลิป' : 'ดูเฉพาะที่รอ feedback'}</Button>
    </div>}
    {gallery && showAdd && operator && <AddTrackedPostForm busy={busy} canSubmit={Boolean(data) && !loadError}
      onCancel={closeAdd} initialReportId={params.get('report') ?? ''} onSubmit={addLink} />}

    {gallery && <section className="track-list" aria-labelledby="tracking-list">
      <div className="track-list__head">
        <div><h2 id="tracking-list">คลิปทั้งหมด <span className="text-muted">{data ? `(${filtered.length}${query || onlyDue || source !== 'all' ? ` จาก ${posts.length}` : ''})` : ''}</span></h2>
          <p className="mt-1 text-sm text-muted">กดที่คลิปเพื่อดูการเติบโตและประวัติยอด แสดงคลิปที่เพิ่มเองและโพสต์จากเพจของเรา อย่างละไม่เกิน 100 รายการล่าสุด</p></div>
        <div className="track-list__tools">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted">ที่มา</span>
            <Select value={source} onChange={(event) => setSource(event.target.value as Source)}
              className={`${controlStyles} w-full text-sm`}>
              <option value="all">ทั้งหมด</option>
              <option value="page">เพจของเรา</option>
              <option value="added">เพิ่มเอง</option>
            </Select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted">เรียงตาม</span>
            <Select value={sortMode} onChange={(event) => setSortMode(event.target.value === 'growth' ? 'growth' : 'default')}
              className={`${controlStyles} w-full text-sm`}>
              <option value="default">เพิ่มล่าสุด</option>
              <option value="growth">วิวเพิ่มรอบล่าสุด</option>
            </Select>
          </label>
          <label className="relative block">
            <span className="sr-only">ค้นหาคลิปหรือลิงก์</span>
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder="ค้นหาคลิป" className={`${controlStyles} w-full pl-9 text-sm`} />
          </label>
        </div>
      </div>
      {!data ? <p className="text-sm text-muted">{loadError ? 'ไม่สามารถโหลดข้อมูลได้' : 'กำลังโหลด…'}</p>
        : posts.length === 0 ? <div className={`${panelStyles} border-dashed p-8 text-center text-sm text-muted`}>
          <Video aria-hidden="true" className="mx-auto mb-2 h-7 w-7" />
          <p className="font-semibold text-ink">ยังไม่มีคลิปที่ติดตาม</p>
          <p className="mt-1">{operator ? 'กด “เพิ่มคลิป” แล้ววางลิงก์เพื่อเริ่มติดตาม โพสต์ใหม่บนเพจของเราจะเพิ่มเข้ามาเอง' : 'ผู้ดูแลสามารถเพิ่มลิงก์เพื่อเริ่มติดตามได้'}</p>
        </div> : filtered.length === 0 ? <p className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">{query ? `ไม่พบคลิปที่ตรงกับ “${search.trim()}” ลองใช้ชื่อคลิป ชื่อ KOL แคมเปญ หรือลิงก์`
          : source === 'page' ? 'ยังไม่มีโพสต์ใหม่จากเพจของเรา ถ้ามี ระบบจะเพิ่มให้เอง' : 'ไม่มีคลิปในกลุ่มนี้'}</p>
          : <ul className="tk-wall" aria-label="คลิปที่ติดตาม">
            {orderedPosts.map((item) => <TrackedPostCard key={item.id} item={item}
              onOpen={(element) => { previewOpener.current = element; }} />)}
          </ul>}
    </section>}

    {teamTools && gallery && <TeamLessons posts={posts} />}
    {teamTools && gallery && data && <MoneySummary posts={posts} />}
    {gallery && data && <KolPerformanceSummary posts={posts} />}

    {postParam && !detail && <div className={`${panelStyles} p-6 text-sm text-muted`} role="status">
      {!data ? loadError ? 'ไม่สามารถโหลดรายละเอียดคลิปได้' : 'กำลังโหลดรายละเอียดคลิป…' : 'ไม่พบคลิปนี้ในรายการล่าสุด'}
    </div>}

    {previewParam && gallery && <PreviewDrawer onClose={() => setParams({})} opener={previewOpener.current}>
      <div className="track-drawer__head sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper p-4">
        <div className="flex items-center gap-1">
          <Button aria-label="ปิดหน้าตัวอย่าง" onClick={() => setParams({})}><X aria-hidden="true" className="h-4 w-4" /></Button>
          {preview && <><Button aria-label="คลิปก่อนหน้า" disabled={previewIndex <= 0} onClick={() => setParams({ preview: String(previewPosts[previewIndex - 1].id) })}><ChevronUp aria-hidden="true" className="h-4 w-4" /></Button>
            <Button aria-label="คลิปถัดไป" disabled={previewIndex < 0 || previewIndex >= previewPosts.length - 1} onClick={() => setParams({ preview: String(previewPosts[previewIndex + 1].id) })}><ChevronDown aria-hidden="true" className="h-4 w-4" /></Button>
            <span className="ml-1 whitespace-nowrap text-xs text-muted">{previewIndex + 1} จาก {previewPosts.length}</span></>}
        </div>
        {preview && <Link to={`?post=${preview.id}`} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-sm font-semibold text-link hover:underline">
          <Maximize2 aria-hidden="true" className="h-4 w-4" /> เปิดหน้าเต็ม</Link>}
      </div>
      {actionError && <div className="px-5 pt-4"><Alert>{actionError}</Alert></div>}
      {loadError && <div className="px-5 pt-4"><Alert>โหลดข้อมูลติดตามไม่สำเร็จ: {loadError} · กำลังแสดงข้อมูลเดิม</Alert></div>}
      {preview ? <PostDetails item={preview} compact campaigns={campaigns} operator={operator} busy={busy} loadError={loadError}
        metric={metric} setMetric={setMetric} color={colors[0]}
        onFeedbackSaved={() => void load()}
        onActive={(item) => void setActive(item)} onDelete={setRemoving}
        onCompare={teamTools && posts.length > 1 ? () => compareFrom(preview.id) : undefined} />
        : <div id="preview-title" className="p-5 text-sm text-muted" role="status">{!data ? 'กำลังโหลดรายละเอียดคลิป…' : 'ไม่พบคลิปนี้ในรายการล่าสุด'}</div>}
    </PreviewDrawer>}

    {detail && <section className={`${panelStyles} track-panel shadow-sm`} aria-labelledby="detail-heading">
      <PostDetails item={detail} compact={false} campaigns={campaigns} operator={operator} busy={busy} loadError={loadError}
        metric={metric} setMetric={setMetric} color={colors[0]}
        onFeedbackSaved={() => void load()}
        onActive={(item) => void setActive(item)} onDelete={setRemoving}
        onCompare={teamTools && posts.length > 1 ? () => compareFrom(detail.id) : undefined} />
    </section>}

    {comparing && <section className={`${panelStyles} track-panel shadow-sm`} aria-labelledby="growth-heading">
      <h2 id="growth-heading" className="sr-only">กราฟเปรียบเทียบการเติบโต</h2>
      <div className="flex flex-wrap gap-5 border-b border-line bg-canvas/70 px-5 py-4">
        <div><p className="mb-2 text-xs font-semibold text-muted">ตัวชี้วัด</p><MetricPicker metric={metric} onChange={setMetric} name="tracking-metric" /></div>
        <fieldset><legend className="mb-2 text-xs font-semibold text-muted">แกนเวลา</legend><div className="flex flex-wrap gap-1">
          {([{ key: 'date', label: 'วันที่' }, { key: 'age', label: 'ชั่วโมงหลังโพสต์' }] as const).map((item) =>
            <label key={item.key} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline-2 ${alignment === item.key ? 'bg-rail text-rail-ink' : 'bg-paper text-muted'}`}>
              <input type="radio" name="tracking-alignment" checked={alignment === item.key} onChange={() => setAlignment(item.key)} className="sr-only" />{item.label}</label>)}
        </div></fieldset>
      </div>
        <div className="grid gap-6 p-5 sm:p-6">
         <div className="min-w-0">
          {comparing && <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="เลือกคลิปบนกราฟ">
            {posts.map((item) => <label key={item.id} className="flex max-w-full cursor-pointer items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1.5 text-sm font-semibold">
            <input type="checkbox" checked={comparedIds.includes(item.id)} disabled={!comparedIds.includes(item.id) && !comparedIds.includes(null)}
              onChange={() => setSlots(toggleClip(comparedIds, item.id))} />
              {compareColors.has(item.id) && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: compareColors.get(item.id) }} aria-hidden="true" />}
              <span className="max-w-48 truncate">{postTitle(item)}</span>
          </label>)}
        </div>}
        <p className="mb-2 text-sm font-semibold">{label}{alignment === 'date' ? ' ตามวันที่' : ' นับจากเวลาโพสต์'}</p>
          <GrowthChart posts={compared} metric={metric} alignment={alignment} postColors={compareColors} />
          <p className="mt-3 text-xs leading-5 text-muted">แสดง 500 ครั้งล่าสุดของแต่ละคลิป ช่วงที่เส้นขาดคือเก็บยอดไม่ได้ ไม่ใช่ศูนย์ ตัวเลขจาก TikTok อาจถูกปัดเศษ{undated > 0 && ` มี ${undated} คลิปที่ไม่แสดง เพราะไม่ทราบเวลาโพสต์`}</p>
         </div>
      </div>
    </section>}

    {teamTools && <p className="track-footnote">feedback ของคลิปที่เชื่อมกับรายงาน จะถูกส่งให้ AI อ่านเมื่อสร้างรายงานแบรนด์ครั้งถัดไป <Link to="/brand-summary" className="font-semibold text-link hover:underline">ไปดูรายงานแบรนด์</Link></p>}
  </div>;
}
