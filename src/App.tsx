import { useEffect, useState } from 'react';
import { Link, Outlet, Route, Routes } from 'react-router-dom';
import { api, post, type User } from './api';
import { RetroLayout } from './components/RetroLayout';
import { errorMessage } from './lib/presentation';
import { LoginPage } from './pages/LoginPage';
import { RunsPage } from './pages/RunsPage';
import { ClipsPage } from './pages/ClipsPage';
import { ClipDetailPage } from './pages/ClipDetailPage';
import { BrandSummaryPage } from './pages/BrandSummaryPage';
import { ComparisonPage } from './pages/ComparisonPage';
import { HomePage } from './pages/HomePage';
import { TrackingPage } from './pages/TrackingPage';
import { LineSharePage } from './pages/LineSharePage';
import './styles/retro-theme.css';
import './styles/retro-system.css';

export function App() {
  return <Routes>
    <Route path="/line-share" element={<LineSharePage />} />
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
    return <main className="retro system-session">
      <div className="system-session__card">
        <div className="system-brand"><span aria-hidden="true" />KaloSight</div>
        <div className="system-session__art" aria-hidden="true"><span /><span /><span /></div>
        {error ? <>
          <span className="tag tag--pink">CONNECTION ISSUE</span>
          <h1>เชื่อมต่อไม่สำเร็จ</h1>
          <div className="alert alert--error" role="alert">{error}</div>
          <button className="btn btn--dark" type="button" onClick={() => setSessionAttempt((attempt) => attempt + 1)}>ลองตรวจการเชื่อมต่ออีกครั้ง</button>
        </> : <>
          <span className="tag tag--mustard">ONE MOMENT</span>
          <h1>กำลังเปิด KaloSight</h1>
          <p role="status">กำลังตรวจสอบการเข้าสู่ระบบ</p>
        </>}
      </div>
    </main>;
  }
  if (!user) return <LoginPage onLogin={setUser} registrationEnabled={registrationEnabled} />;

  return <Routes>
    <Route element={<RetroLayout user={user} onLogout={() => void logout()} error={error}><Outlet /></RetroLayout>}>
      <Route path="/" element={<HomePage />} />
      <Route path="/brand-comparisons" element={<ComparisonPage operator={user.operator} />} />
      <Route path="/brand-summary" element={<BrandSummaryPage operator={user.operator} />} />
      <Route path="/tracking" element={<TrackingPage operator={user.operator} />} />
      <Route path="/runs" element={<RunsPage operator={user.operator} />} />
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
