import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import { api, post, type User } from './api';
import { PageErrorBoundary } from './components/PageErrorBoundary';
import { RetroLayout } from './components/RetroLayout';
import { errorMessage } from './lib/presentation';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import './styles/retro-theme.css';
import './styles/retro-system.css';
import './styles/workspace-theme.css';
import './styles/sv-shell.css';
import { Loading } from './components/Loading';
import { usePageFade } from './lib/usePageFade';

const ahead: (() => Promise<unknown>)[] = [];
/** Pages other than home and login load after the first screen; one that has arrived opens at once, without the loading step. */
function page<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let ready: ComponentType<P> | undefined;
  const fetch = async () => ready = await load();
  const Later = lazy(async () => ({ default: await fetch() })) as unknown as ComponentType<P>;
  ahead.push(fetch);
  return function Page(props: P) {
    // Chosen once: changing it while the page is open would throw away what was typed there.
    const [Chosen] = useState(() => ready ?? Later);
    return <Chosen {...props} />;
  };
}

const RunsPage = page(() => import('./pages/RunsPage').then((module) => module.RunsPage));
const ClipsPage = page(() => import('./pages/ClipsPage').then((module) => module.ClipsPage));
const ComparePage = page(() => import('./pages/ComparePage').then((module) => module.ComparePage));
const ClipReportPage = page(() => import('./pages/ClipReportPage').then((module) => module.ClipReportPage));
const ClipDetailPage = page(() => import('./pages/ClipDetailPage').then((module) => module.ClipDetailPage));
const BrandSummaryPage = page(() => import('./pages/BrandSummaryPage').then((module) => module.BrandSummaryPage));
const ComparisonPage = page(() => import('./pages/ComparisonPage').then((module) => module.ComparisonPage));
const TrackingPage = page(() => import('./pages/TrackingPage').then((module) => module.TrackingPage));
const BrandsPage = page(() => import('./pages/BrandsPage').then((module) => module.BrandsPage));
const MarketBrandPage = page(() => import('./pages/MarketBrandPage').then((module) => module.MarketBrandPage));
const BriefsPage = page(() => import('./pages/BriefsPage').then((module) => module.BriefsPage));
const ContentPage = page(() => import('./pages/ContentPage').then((module) => module.ContentPage));
const MembersPage = page(() => import('./pages/MembersPage').then((module) => module.MembersPage));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const SharedBriefPage = lazy(() => import('./pages/SharedBriefPage').then((module) => ({ default: module.SharedBriefPage })));
const LineSharePage = lazy(() => import('./pages/LineSharePage').then((module) => ({ default: module.LineSharePage })));

export function App() {
  return <Routes>
    <Route path="/line-share" element={<div className="retro retro-home workspace-theme"><PageErrorBoundary><Suspense fallback={null}><LineSharePage /></Suspense></PageErrorBoundary></div>} />
    <Route path="/privacy" element={<PageErrorBoundary><Suspense fallback={null}><PrivacyPage /></Suspense></PageErrorBoundary>} />
    <Route path="/brief/:key" element={<PageErrorBoundary><Suspense fallback={null}><SharedBriefPage /></Suspense></PageErrorBoundary>} />
    <Route path="*" element={<AuthenticatedApp />} />
  </Routes>;
}

function AuthenticatedApp() {
  const [user, setUser] = useState<User | null>();
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  const [error, setError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const { location, type } = usePageFade();

  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => ahead.forEach((fetch) => void fetch().catch(() => {})), 2500);
    return () => window.clearTimeout(timer);
  }, [!user]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<{ user: User | null; registration_enabled: boolean }>('auth/session/', { signal: controller.signal })
      .then((session) => { if (!controller.signal.aborted) { setUser(session.user); setRegistrationEnabled(session.registration_enabled); } })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, [sessionAttempt]);

  async function logout() {
    setError('');
    setUser(undefined); // the opening screen comes up at once, so nobody presses a second time
    const problem = await post('auth/logout/').then(() => '', errorMessage);
    try {
      // Being signed out already, in another tab for example, is what was asked for: only a session that is still open is a problem.
      const session = await api<{ user: User | null }>('auth/session/');
      setError(session.user ? problem : '');
      setUser(session.user);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }

  if (user === undefined) {
    return <main className="retro workspace-theme system-session">
      <div className="system-session__card">
        <div className="sv-boot" aria-hidden="true">
          <span className="sv-boot__mark"><span>SHU</span><span>GAR</span></span>
          <span className="sv-boot__name">{'ShugarVibe'.split('').map((letter, index) =>
            <span key={index} style={{ animationDelay: `${300 + index * 45}ms` }}>{letter}</span>)} <em>Sight</em></span>
        </div>
        {error ? <>
          <span className="tag tag--pink">CONNECTION ISSUE</span>
          <h1>เชื่อมต่อไม่สำเร็จ</h1>
          <div className="alert alert--error" role="alert">{error}</div>
          <button className="btn btn--dark" type="button" onClick={() => setSessionAttempt((attempt) => attempt + 1)}>ลองตรวจการเชื่อมต่ออีกครั้ง</button>
        </> : <>
          <h1 className="sr-only">กำลังเปิด ShugarVibe Sight</h1>
          <Loading label="กำลังเปิดระบบและตรวจสอบการเข้าสู่ระบบ" mark={false} />
        </>}
      </div>
    </main>;
  }
  if (!user) return <LoginPage onLogin={setUser} registrationEnabled={registrationEnabled} />;

  return <Routes location={location}>
    <Route element={<RetroLayout user={user} arrival={type} onLogout={() => void logout()} error={error}><PageErrorBoundary><Suspense fallback={<PageLoading />}><Outlet /></Suspense></PageErrorBoundary></RetroLayout>}>
      <Route path="/" element={<HomePage team={user.operator} />} />
      <Route path="/clip-report" element={<ClipReportPage />} />
      <Route path="/compare" element={<ComparePage team={user.operator} />} />
      <Route path="/brand-comparisons" element={<ComparisonPage operator={user.operator} />} />
      <Route path="/brand-summary" element={<BrandSummaryPage operator={user.operator} />} />
      <Route path="/tracking" element={<TrackingPage operator={user.operator} />} />
      <Route path="/runs" element={<RunsPage operator={user.operator} />} />
      <Route path="/content" element={<ContentPage user={user} />} />
      <Route path="/brands" element={<BrandsPage user={user} />} />
      <Route path="/brand/:id" element={<MarketBrandPage />} />
      <Route path="/briefs" element={<BriefsPage user={user} />} />
      <Route path="/members" element={<MembersPage operator={user.operator} />} />
      <Route path="/clips" element={<ClipsPage />} />
      <Route path="/clips/:id" element={<ClipDetailPage />} />
      <Route path="*" element={<section className="home-wrap system-missing">
        <div className="system-missing__card">
          <div>
            <span className="tag tag--mustard">PAGE NOT FOUND</span>
            <h1>ไม่พบหน้านี้</h1>
            <p>หน้าที่คุณต้องการอาจถูกย้ายหรือไม่มีอยู่แล้ว</p>
            <Link className="btn btn--dark" to="/">กลับไปที่หน้าแรก</Link>
          </div>
          <div className="system-missing__art" aria-hidden="true"><span>404</span><strong>LOST<br />IN THE<br />ARCHIVE</strong></div>
        </div>
      </section>} />
    </Route>
  </Routes>;
}

function PageLoading() {
  return <div className="home-wrap"><Loading label="กำลังเปิดหน้า" /></div>;
}
