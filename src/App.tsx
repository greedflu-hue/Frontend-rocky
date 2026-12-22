import { lazy, Suspense, useEffect, useState } from 'react';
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

// Pages other than home and login load on first visit, so the first screen downloads less.
const RunsPage = lazy(() => import('./pages/RunsPage').then((module) => ({ default: module.RunsPage })));
const ClipsPage = lazy(() => import('./pages/ClipsPage').then((module) => ({ default: module.ClipsPage })));
const ComparePage = lazy(() => import('./pages/ComparePage').then((module) => ({ default: module.ComparePage })));
const ClipReportPage = lazy(() => import('./pages/ClipReportPage').then((module) => ({ default: module.ClipReportPage })));
const ClipDetailPage = lazy(() => import('./pages/ClipDetailPage').then((module) => ({ default: module.ClipDetailPage })));
const BrandSummaryPage = lazy(() => import('./pages/BrandSummaryPage').then((module) => ({ default: module.BrandSummaryPage })));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage').then((module) => ({ default: module.ComparisonPage })));
const TrackingPage = lazy(() => import('./pages/TrackingPage').then((module) => ({ default: module.TrackingPage })));
const BrandsPage = lazy(() => import('./pages/BrandsPage').then((module) => ({ default: module.BrandsPage })));
const BriefsPage = lazy(() => import('./pages/BriefsPage').then((module) => ({ default: module.BriefsPage })));
const ContentPage = lazy(() => import('./pages/ContentPage').then((module) => ({ default: module.ContentPage })));
const MembersPage = lazy(() => import('./pages/MembersPage').then((module) => ({ default: module.MembersPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((module) => ({ default: module.PrivacyPage })));
const LineSharePage = lazy(() => import('./pages/LineSharePage').then((module) => ({ default: module.LineSharePage })));

export function App() {
  return <Routes>
    <Route path="/line-share" element={<div className="retro retro-home workspace-theme"><PageErrorBoundary><Suspense fallback={null}><LineSharePage /></Suspense></PageErrorBoundary></div>} />
    <Route path="/privacy" element={<PageErrorBoundary><Suspense fallback={null}><PrivacyPage /></Suspense></PageErrorBoundary>} />
    <Route path="*" element={<AuthenticatedApp />} />
  </Routes>;
}

function AuthenticatedApp() {
  const [user, setUser] = useState<User | null>();
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  const [error, setError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<{ user: User | null; registration_enabled: boolean }>('auth/session/', { signal: controller.signal })
      .then((session) => { if (!controller.signal.aborted) { setUser(session.user); setRegistrationEnabled(session.registration_enabled); } })
      .catch((failure) => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, [sessionAttempt]);

  async function logout() {
    try {
      await post('auth/logout/');
      setError('');
      setUser(undefined);
      setSessionAttempt((attempt) => attempt + 1);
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

  return <Routes>
    <Route element={<RetroLayout user={user} onLogout={() => void logout()} error={error}><PageErrorBoundary><Suspense fallback={<PageLoading />}><Outlet /></Suspense></PageErrorBoundary></RetroLayout>}>
      <Route path="/" element={<HomePage />} />
      <Route path="/clip-report" element={<ClipReportPage />} />
      <Route path="/compare" element={<ComparePage />} />
      <Route path="/brand-comparisons" element={<ComparisonPage operator={user.operator} />} />
      <Route path="/brand-summary" element={<BrandSummaryPage operator={user.operator} />} />
      <Route path="/tracking" element={<TrackingPage operator={user.operator} />} />
      <Route path="/runs" element={<RunsPage operator={user.operator} />} />
      <Route path="/content" element={<ContentPage user={user} />} />
      <Route path="/brands" element={<BrandsPage user={user} />} />
      <Route path="/briefs" element={<BriefsPage user={user} />} />
      <Route path="/members" element={<MembersPage operator={user.operator} />} />
      <Route path="/clips" element={<ClipsPage />} />
      <Route path="/clips/:id" element={<ClipDetailPage operator={user.operator} />} />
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
