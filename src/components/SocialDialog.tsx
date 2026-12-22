import { useEffect, useState } from 'react';
import { api, post } from '../api';
import { ProviderIcon } from '../features/auth/ProviderIcon';
import { providerNames, type Provider, type SocialState } from '../features/auth/social';
import { errorMessage } from '../lib/presentation';
import { Alert } from './Alert';
import { FormDialog } from './FormDialog';
import { Loading } from './Loading';

/** Which outside accounts can sign in as this member. */
export function SocialDialog({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<SocialState>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api<SocialState>('auth/social/').then(setState).catch((failure) => setError(errorMessage(failure))); }, []);

  async function change(provider: Provider, linked: boolean) {
    setBusy(true);
    setError('');
    try {
      if (!linked) {
        window.location.assign((await post<{ url: string }>('auth/social/start/', { provider })).url);
        return; // stays busy until the other page opens
      }
      const result = await post<{ linked: Provider[] }>('auth/social/unlink/', { provider });
      setState((old) => old && { ...old, linked: result.linked });
    } catch (failure) { setError(errorMessage(failure)); }
    setBusy(false);
  }

  // A service switched off later still shows while it is linked, so it can be removed.
  const shown = state && (Object.keys(providerNames) as Provider[]).filter((name) => state.providers.includes(name) || state.linked.includes(name));
  return <FormDialog title="บัญชีที่ใช้เข้าสู่ระบบ" busy={busy} onClose={onClose}>
    <p className="social-note">เชื่อมไว้แล้วกดปุ่มเดียวเข้าได้ ไม่ต้องพิมพ์รหัสผ่าน</p>
    {error && <Alert className="mb-0">{error}</Alert>}
    {!state && !error && <Loading label="กำลังโหลด" />}
    {shown && (shown.length ? <ul className="social-list">{shown.map((name) => {
      const linked = state.linked.includes(name);
      return <li key={name}><ProviderIcon provider={name} /><span><b>{providerNames[name]}</b><small>{linked ? 'เชื่อมแล้ว' : 'ยังไม่ได้เชื่อม'}</small></span>
        <button type="button" className="btn" disabled={busy} aria-label={`${linked ? 'ยกเลิกการเชื่อม' : 'เชื่อม'} ${providerNames[name]}`}
          onClick={() => void change(name, linked)}>{linked ? 'ยกเลิก' : 'เชื่อม'}</button></li>;
    })}</ul> : <p className="social-note">ยังไม่เปิดใช้การเข้าสู่ระบบด้วยบัญชีอื่น</p>)}
  </FormDialog>;
}
