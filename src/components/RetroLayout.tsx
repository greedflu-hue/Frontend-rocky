import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { User } from '../api';
import '../styles/retro-theme.css';
import '../styles/retro-home.css';
import '../styles/retro-comparison.css';
import '../styles/retro-summary.css';
import '../styles/luxury-home.css';
import '../styles/sv-shell.css';

const navigation = [
  ['/', 'หน้าแรก'], ['/clip-report', 'Clip Report'], ['/clips', 'คลังคลิป'], ['/runs', 'รอบการทำงาน'],
  ['/brand-summary', 'สรุปแบรนด์'], ['/brand-comparisons', 'บทวิเคราะห์รวม'], ['/tracking', 'ติดตามคลิป'],
] as const;

export function RetroLayout({ user, onLogout, error, children }: {
  user: User;
  onLogout: () => void;
  error: string;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  // The header tightens and gains a soft shadow once the page moves under it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // A soft pill glides to the hovered menu item and settles back on the current page.
  const moveTo = useCallback((target: Element | null | undefined, instant = false) => {
    const bar = nav.current, mark = pill.current;
    if (!bar || !mark) return;
    if (!(target instanceof HTMLElement)) { mark.style.opacity = '0'; return; }
    mark.style.transition = instant ? 'none' : '';
    mark.style.width = `${target.offsetWidth}px`;
    mark.style.transform = `translateX(${target.offsetLeft}px)`;
    mark.style.opacity = '1';
  }, []);
  const settle = useCallback((instant = false) => moveTo(nav.current?.querySelector('a.active'), instant), [moveTo]);
  useLayoutEffect(() => {
    settle(true);
    const onResize = () => settle(true);
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(() => settle(true));
    return () => window.removeEventListener('resize', onResize);
  }, [settle]);
  useEffect(() => { settle(); nav.current?.querySelector('a.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname, settle]);

  const home = pathname === '/';
  const initial = user.username.trim().charAt(0).toUpperCase() || '?';
  return <div className={`retro retro-home workspace-theme${home ? ' luxury-home' : ''}`}>
    <a className="skip" href="#home-main">ข้ามไปที่เนื้อหา</a>
    <header className="sv-header" data-scrolled={scrolled}>
      <div className="sv-header__top">
        <span className="sv-header__side" aria-hidden="true" />
        <Link className="sv-brand" to="/" aria-label="ShugarVibe Sight หน้าแรก">
          <span className="sv-brand__mark" aria-hidden="true"><span>SHU</span><span>GAR</span></span>
          <span className="sv-brand__name">ShugarVibe <em>Sight</em></span>
        </Link>
        <div className="sv-header__side sv-header__user">
          <span className="sv-user" title={user.username}><span className="sv-user__avatar" aria-hidden="true">{initial}</span>
            <span className="sv-user__name">{user.username}</span></span>
          <button type="button" className="sv-logout" onClick={onLogout} aria-label={`ออกจากระบบ ${user.username}`} title="ออกจากระบบ">
            <LogOut size={16} aria-hidden="true" /><span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
      <nav ref={nav} className="sv-nav" aria-label="เมนูหลัก" onMouseLeave={() => settle()}>
        <span ref={pill} className="sv-nav__pill" aria-hidden="true" />
        {navigation.map(([path, label]) => <NavLink key={path} to={path} end={path === '/'}
          onMouseEnter={(event) => moveTo(event.currentTarget)} onFocus={(event) => moveTo(event.currentTarget)}
          onBlur={() => settle()}>{label}</NavLink>)}
      </nav>
    </header>
    <main id="home-main" key={pathname} className="page-enter">
      {error && <div className="home-wrap home-alert"><div className="alert alert--error" role="alert">{error}</div></div>}
      {children}
    </main>
    <footer className="home-note">
      <div className="home-wrap">รายงาน AI ต้องตรวจตัวเลข หลักฐาน และข้อสันนิษฐานก่อนนำไปใช้ ยอดวิวไม่ใช่ยอดขาย และข้อมูลชุดนี้ยังพิสูจน์เหตุและผลไม่ได้</div>
    </footer>
  </div>;
}
