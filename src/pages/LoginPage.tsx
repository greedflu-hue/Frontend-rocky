import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api, post, type User } from '../api';
import { PasswordStrength } from '../components/PasswordStrength';
import { ProviderIcon } from '../features/auth/ProviderIcon';
import { providerNames, takeSocialResult, type Provider, type SocialState } from '../features/auth/social';
import { errorMessage } from '../lib/presentation';
import '../styles/retro-theme.css';
import { SugarField } from '../features/sugar/SugarField';
import '../styles/sv-auth.css';

export function LoginPage({ onLogin, registrationEnabled }: {
  onLogin: (user: User) => void; registrationEnabled: boolean;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const registering = mode === 'register';
  const [providers, setProviders] = useState<Provider[]>([]);

  useEffect(() => {
    const result = takeSocialResult();
    if (result) (result.ok ? setNotice : setError)(result.text);
    // Extra ways in: when this fails, the form still works.
    api<SocialState>('auth/social/').then((state) => setProviders(state.providers)).catch(() => undefined);
  }, []);

  async function openProvider(provider: Provider) {
    setBusy(true);
    setError('');
    setNotice('');
    try { window.location.assign((await post<{ url: string }>('auth/social/start/', { provider })).url); }
    catch (failure) { setError(errorMessage(failure)); setBusy(false); }
  }

  function changeMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
    setNotice('');
    setShowPassword(false);
    setTyped({ password: '', confirmation: '' });
  }

  // Read as the person types, only to say early what would be refused on submit.
  const [typed, setTyped] = useState({ password: '', confirmation: '' });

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

  return <main className="retro workspace-theme sv-auth">
    <section className="sv-auth__scene" aria-hidden="true">
      <SugarField />
      <div className="sv-auth__scene-copy">
        <div className="sv-auth__brand">
          <span className="sv-brand__mark"><span>SHU</span><span>GAR</span></span>
          <span className="sv-brand__name">ShugarVibe <em>Sight</em></span>
        </div>
        <h1>ทุกคลิปมีเรื่องเล่า<br /><span>มาหาคำตอบกัน</span></h1>
      </div>
    </section>

    <section className="sv-auth__side" aria-labelledby="auth-heading">
      <div className="sv-auth__card">
        <div className="sv-auth__heading" key={`heading-${mode}`}>
          <h2 id="auth-heading">{registering ? 'ขอเข้าร่วมทีม' : 'สวัสดีครับ!'}</h2>
          <p>{registering ? <>กรุณา<strong>สมัครสมาชิก</strong>เพื่อขอเข้าใช้งาน</> : <>กรุณา<strong>เข้าสู่ระบบ</strong>เพื่อดำเนินการต่อ</>}</p>
        </div>
        {error && <div className="alert alert--error sv-auth__message" role="alert">{error}</div>}
        {notice && <div className="alert alert--ok sv-auth__message" role="status">{notice}</div>}
        {registering && !registrationEnabled ? <div className="sv-auth__closed">
          <strong>ยังไม่เปิดรับสมัครผ่านเว็บไซต์</strong>
          <p>ติดต่อผู้ดูแลเพื่อขอบัญชีสำหรับทีม แล้วกลับมาเข้าสู่ระบบได้ที่นี่</p>
        </div> : <form key={mode} className="sv-auth__form" noValidate onSubmit={submit}>
          <label className="sv-auth__field" htmlFor="auth-username"><span>ชื่อผู้ใช้</span>
            <input id="auth-username" name="username" autoComplete="username" maxLength={150} required />
          </label>
          <label className="sv-auth__field" htmlFor="auth-password"><span>รหัสผ่าน</span>
            <span className="sv-auth__with-eye">
              <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={registering ? 'new-password' : 'current-password'} maxLength={256} required
                onChange={(event) => { const password = event.target.value; setTyped((value) => ({ ...value, password })); }} />
              <button type="button" className="sv-auth__eye" aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
              </button>
            </span>
          </label>
          {registering && <>
            {typed.password && <PasswordStrength password={typed.password} className="sv-auth__hint" />}
            <label className="sv-auth__field" htmlFor="auth-confirm"><span>ยืนยันรหัสผ่าน</span>
              <input id="auth-confirm" name="password_confirmation" type={showPassword ? 'text' : 'password'}
                autoComplete="new-password" maxLength={256} required aria-describedby="auth-match"
                onChange={(event) => { const confirmation = event.target.value; setTyped((value) => ({ ...value, confirmation })); }} />
            </label>
            <p id="auth-match" className="sv-auth__hint" role="status">
              {typed.confirmation && (typed.confirmation === typed.password ? '✓ รหัสผ่านตรงกัน' : 'รหัสผ่านยังไม่ตรงกัน')}
            </p>
            <p className="sv-auth__hint">อย่างน้อย 8 ตัวอักษร · บัญชีใหม่ต้องได้รับการอนุมัติจากผู้ดูแลก่อนใช้งาน</p>
          </>}
          {!registering && ['localhost', '127.0.0.1'].includes(window.location.hostname) && <p className="sv-auth__hint">
            กำลังเปิดเว็บในเครื่อง · บัญชีของเว็บจริงใช้ที่นี่ไม่ได้ ถ้าต่อกับฐานข้อมูลในเครื่อง
          </p>}
          <button className="sv-auth__submit" type="submit" disabled={busy}>
            {busy ? <><span className="sv-auth__spinner" aria-hidden="true" />กำลังดำเนินการ</> : registering ? 'ส่งคำขอสมัคร' : 'เข้าสู่ระบบ'}
          </button>
        </form>}
        {providers.length > 0 && (!registering || registrationEnabled) && <div className="sv-auth__social">
          <p>หรือ</p>
          {providers.map((name) => <button key={name} type="button" disabled={busy} onClick={() => void openProvider(name)}>
            <ProviderIcon provider={name} />{registering ? 'สมัคร' : 'เข้าสู่ระบบ'}ด้วย {providerNames[name]}</button>)}
        </div>}
        <p className="sv-auth__switch">
          {registering ? 'มีบัญชีแล้ว? ' : 'สมาชิกใหม่? '}
          <button type="button" disabled={busy} onClick={() => changeMode(registering ? 'login' : 'register')}>
            {registering ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
          </button>
        </p>
      </div>
      <p className="sv-auth__foot">ShugarVibe Sight · พื้นที่สำหรับทีม ดูแลบัญชีโดยผู้ดูแลระบบ<br /><a href="/privacy">นโยบายความเป็นส่วนตัว</a></p>
    </section>
  </main>;
}
