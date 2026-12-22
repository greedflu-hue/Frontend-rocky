import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, Link2, LogOut, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import type { User } from '../api';
import { useMenu } from '../lib/useMenu';
import { takeSocialResult } from '../features/auth/social';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { SocialDialog } from './SocialDialog';
import { Toast } from './Toast';

/** The round initial at the top right: who is signed in, manage members (operators), change password, sign out. */
export function AccountMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [linking, setLinking] = useState(false);
  const [notice, setNotice] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const initial = user.username.trim().charAt(0).toUpperCase() || '?';

  useEffect(() => setOpen(false), [pathname]);
  // Back from linking Google, Facebook or TikTok.
  useEffect(() => { const result = takeSocialResult(); if (result) setNotice(result.text); }, []);
  useMenu(open, () => setOpen(false), button, menu);

  // Runs once the form has left the page; while it is open nothing behind it can take focus.
  useEffect(() => changing || linking ? () => button.current?.focus() : undefined, [changing, linking]);

  return <div className="sv-account">
    <button ref={button} type="button" className="sv-user" aria-label={`บัญชี ${user.username}`} aria-haspopup="menu"
      aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span className="sv-user__avatar" aria-hidden="true">{initial}</span>
      <span className="sv-user__name">{user.username}</span>
      <ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div className="sv-menu">
      <div className="sv-account__who">
        <b>{user.username}</b>
        <small>{user.operator ? 'ผู้ดูแล' : 'สมาชิก'}</small>
      </div>
      <div ref={menu} role="menu" aria-label="บัญชี">
        {user.operator && <Link to="/members" role="menuitem" onClick={() => setOpen(false)}>
          <Users size={16} aria-hidden="true" />จัดการสมาชิก</Link>}
        <button type="button" role="menuitem" onClick={() => { setOpen(false); setChanging(true); }}>
          <KeyRound size={16} aria-hidden="true" />เปลี่ยนรหัสผ่าน</button>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); setLinking(true); }}>
          <Link2 size={16} aria-hidden="true" />บัญชีที่ใช้เข้าสู่ระบบ</button>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); onLogout(); }}>
          <LogOut size={16} aria-hidden="true" />ออกจากระบบ</button>
      </div>
    </div>}
    {changing && <ChangePasswordDialog username={user.username} onClose={() => setChanging(false)} onChanged={() => {
      setChanging(false);
      setNotice('เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นที่ใช้บัญชีนี้ต้องเข้าสู่ระบบใหม่');
    }} />}
    {linking && <SocialDialog onClose={() => setLinking(false)} />}
    <Toast message={notice} onClose={() => setNotice('')} />
  </div>;
}
