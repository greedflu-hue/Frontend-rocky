import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { post, type User } from '../api';
import { errorMessage } from '../lib/presentation';
import '../styles/retro-theme.css';
import '../styles/retro-auth.css';

export function LoginPage({ onLogin, registrationEnabled }: {
  onLogin: (user: User) => void; registrationEnabled: boolean;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const registering = mode === 'register';

  function changeMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
    setNotice('');
    setShowPassword(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const username = String(data.get('username') ?? '');
    const password = String(data.get('password') ?? '');
    const confirmation = String(data.get('password_confirmation') ?? '');
    if (!username.trim() || !password || (registering && !confirmation)) {
      setError('กรอกข้อมูลให้ครบ');
      form.querySelector<HTMLInputElement>('input:invalid')?.focus();
      return;
    }
    if (registering && password !== confirmation) {
      setError('รหัสผ่านยืนยันไม่ตรงกัน');
      form.querySelector<HTMLInputElement>('#auth-confirm')?.focus();
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (registering) {
        const result = await post<{ detail: string }>('auth/register/', {
          username, password, password_confirmation: confirmation,
        });
        setMode('login');
        setShowPassword(false);
        setNotice(result.detail);
      } else {
        const result = await post<{ user: User }>('auth/login/', { username, password });
        onLogin(result.user);
      }
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <main className="retro workspace-theme auth-page">
    <header className="auth-top">
      <div className="auth-brand"><span className="auth-brand__mark" aria-hidden="true" />ShugarVibe Sight</div>
      <span className="auth-top__note">THE CONTENT INTELLIGENCE CLUB <Sparkles aria-hidden="true" size={16} /></span>
    </header>
    <div className="auth-layout">
      <section className="auth-story" aria-labelledby="auth-story-title">
        <span className="tag tag--mustard">YOUR CONTENT, IN FOCUS</span>
        <h1 id="auth-story-title">ทุกคลิปมีเรื่องเล่า<br /><span>มาหาคำตอบกัน</span></h1>
        <p>จากข้อมูลคลิป สู่ไอเดียที่ทีมลงมือทำต่อได้ รวบรวม วิเคราะห์ และติดตามไว้ในที่เดียว</p>
        <div className="auth-art" aria-hidden="true">
          <div className="auth-art__sun" />
          <div className="auth-art__dots" />
          <div className="auth-art__card">
            <div className="auth-art__card-head"><span>THE SHUGARVIBE SIGHT EDIT</span><span>✦</span></div>
            <div className="auth-art__play"><span>▶</span></div>
            <div className="auth-art__card-bottom"><span>CLIP / INSIGHT / ACTION</span><span>01 — 03</span></div>
          </div>
          <div className="auth-art__stamp">LESS GUESS<br />MORE<br />INSIGHT</div>
          <div className="auth-art__spark">✳</div>
        </div>
        <div className="auth-story__footer"><span>MADE FOR CURIOUS TEAMS</span><span>✦</span><span>LET'S FIND THE STORY</span></div>
      </section>

      <section className="auth-side" aria-labelledby="auth-heading">
        <div className="auth-ticket">
          <div className="auth-ticket__top"><span>MEMBER ACCESS</span><span>KS / 01</span></div>
          <div className="auth-ticket__body">
            <div className="auth-tabs" aria-label="เลือกการเข้าสู่ระบบหรือสมัครสมาชิก">
              <button type="button" aria-pressed={!registering} disabled={busy} onClick={() => changeMode('login')}>เข้าสู่ระบบ</button>
              <button type="button" aria-pressed={registering} disabled={busy} onClick={() => changeMode('register')}>สมัครสมาชิก</button>
            </div>
            <div className="auth-heading">
              <span className="eyebrow">{registering ? 'JOIN THE CLUB' : 'WELCOME BACK'}</span>
              <h2 id="auth-heading">{registering ? 'มาร่วมทีมกัน' : 'พร้อมดูคลิปให้ลึกขึ้น?'}</h2>
              <p>{registering ? 'สมัครบัญชีเพื่อขอเข้าร่วมพื้นที่ของทีม' : 'เข้าสู่ระบบ แล้วไปต่อจากไอเดียที่คุณค้นพบ'}</p>
            </div>
            {error && <div className="alert alert--error auth-message" role="alert">{error}</div>}
            {notice && <div className="alert alert--ok auth-message" role="status">{notice}</div>}
            {registering && !registrationEnabled ? <div className="auth-closed">
              <strong>ยังไม่เปิดรับสมัครผ่านเว็บไซต์</strong>
              <p>ติดต่อผู้ดูแลเพื่อขอบัญชีสำหรับทีม แล้วกลับมาเข้าสู่ระบบได้ที่นี่</p>
              <button type="button" className="btn" onClick={() => changeMode('login')}>กลับไปเข้าสู่ระบบ</button>
            </div> : <form key={mode} className="auth-form" noValidate onSubmit={submit}>
              <label className="auth-field" htmlFor="auth-username"><span>ชื่อผู้ใช้ <small>USERNAME</small></span>
                <input className="input" id="auth-username" name="username" autoComplete="username" maxLength={150} required placeholder="ชื่อผู้ใช้ของคุณ" />
              </label>
              <label className="auth-field" htmlFor="auth-password"><span>รหัสผ่าน <small>PASSWORD</small></span></label>
              <div className="auth-password">
                <input className="input" id="auth-password" name="password" type={showPassword ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'} maxLength={256} required placeholder="รหัสผ่านของคุณ" />
                <button type="button" aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                </button>
              </div>
              {registering && <>
                <p className="auth-hint">อย่างน้อย 8 ตัวอักษร ไม่ใช้รหัสผ่านที่เดาง่ายหรือคล้ายชื่อผู้ใช้</p>
                <label className="auth-field" htmlFor="auth-confirm"><span>ยืนยันรหัสผ่าน <small>CONFIRM PASSWORD</small></span>
                  <input className="input" id="auth-confirm" name="password_confirmation" type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password" maxLength={256} required placeholder="พิมพ์รหัสผ่านอีกครั้ง" />
                </label>
                <p className="auth-approval">บัญชีใหม่ต้องได้รับการอนุมัติจากผู้ดูแลก่อนเข้าสู่ระบบ</p>
              </>}
              <button className="btn btn--primary auth-submit" type="submit" disabled={busy}>
                {busy ? 'กำลังดำเนินการ…' : registering ? 'ส่งคำขอสมัคร' : 'เข้าสู่ระบบ'} <ArrowRight size={19} aria-hidden="true" />
              </button>
            </form>}
          </div>
          <div className="auth-ticket__bottom"><span>GOOD IDEAS START HERE</span><span>✦</span></div>
        </div>
        <p className="auth-side__note">พื้นที่สำหรับทีม · ดูแลบัญชีโดยผู้ดูแลระบบ</p>
      </section>
    </div>
  </main>;
}
