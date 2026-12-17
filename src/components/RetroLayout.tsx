import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollHint } from './ScrollHint';
import { ArrowUp, ChevronDown, LogOut } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { User } from '../api';
import { glide } from '../lib/motion';
import '../styles/retro-theme.css';
import '../styles/retro-home.css';
import '../styles/retro-comparison.css';
import '../styles/retro-summary.css';
import '../styles/luxury-home.css';
import '../styles/sv-shell.css';

const navigation = [
  ['/', 'หน้าแรก'], ['/clip-report', 'Clip Report'], ['/compare', 'เปรียบเทียบแบรนด์'], ['/clips', 'คลังคลิป'],
] as const;
/** Working pages the team opens less often, grouped behind one menu button. */
const tools = [
  ['/runs', 'รอบการทำงาน', 'ดึงข้อมูลและดูประวัติแต่ละรอบ'], ['/brand-summary', 'สรุปแบรนด์', 'สร้างรายงานสรุปทีละแบรนด์'],
  ['/brand-comparisons', 'บทวิเคราะห์รวม', 'เทียบหลายแบรนด์ด้วย AI'], ['/tracking', 'ติดตามคลิป', 'ติดตามยอดคลิปที่ลงแล้ว'],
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

  // The brand shrinks and the header gains a soft shadow once the page moves under it.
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
    glide(mark, target, instant);
    mark.style.opacity = '1';
  }, []);
  const settle = useCallback((instant = false) => moveTo(nav.current?.querySelector('.active'), instant), [moveTo]);
  useLayoutEffect(() => {
    settle(true);
    const onResize = () => settle(true);
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(() => settle(true));
    return () => window.removeEventListener('resize', onResize);
  }, [settle]);
  useEffect(() => { settle(); nav.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname, settle]);

  useEffect(() => {
    const base = document.title;
    const page = [...navigation, ...tools].find(([path]) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)));
    if (page) document.title = `${page[1]} · ShugarVibe Sight`;
    return () => { document.title = base; };
  }, [pathname]);

  const [farDown, setFarDown] = useState(false);
  useEffect(() => {
    const onScroll = () => setFarDown(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);
  const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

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
      <ScrollHint><nav ref={nav} className="sv-nav" aria-label="เมนูหลัก" onMouseLeave={() => settle()}>
        <span ref={pill} className="sv-nav__pill" aria-hidden="true" />
        {navigation.map(([path, label]) => <NavLink key={path} to={path} end={path === '/'}
          onMouseEnter={(event) => moveTo(event.currentTarget)} onFocus={(event) => moveTo(event.currentTarget)}
          onBlur={() => settle()}>{label}</NavLink>)}
        <ToolsMenu pathname={pathname} onHover={moveTo} onLeave={() => settle()} />
      </nav></ScrollHint>
    </header>
    <main id="home-main" key={pathname} className="page-enter">
      {error && <div className="home-wrap home-alert"><div className="alert alert--error" role="alert">{error}</div></div>}
      {children}
    </main>
    <footer className="home-note">
      <div className="home-wrap">รายงาน AI ต้องตรวจตัวเลข หลักฐาน และข้อสันนิษฐานก่อนนำไปใช้ ยอดวิวไม่ใช่ยอดขาย และข้อมูลชุดนี้ยังพิสูจน์เหตุและผลไม่ได้</div>
    </footer>
    {farDown && <button type="button" className="sv-to-top" aria-label="กลับขึ้นบนสุด" title="กลับขึ้นบนสุด" onClick={toTop}>
      <ArrowUp size={18} aria-hidden="true" /></button>}
  </div>;
}


/** "เครื่องมือ" button with a dropdown; the menu is fixed-positioned so the scrolling nav bar cannot clip it. */
function ToolsMenu({ pathname, onHover, onLeave }: {
  pathname: string; onHover: (target: Element) => void; onLeave: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 0, left: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = tools.find(([path]) => pathname.startsWith(path));

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = button.current!.getBoundingClientRect();
      setPlace({ top: rect.bottom + 6, left: Math.min(Math.max(8, rect.left + rect.width / 2 - 140), window.innerWidth - 288) });
    };
    place();
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { passive: true });
    menu.current?.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place);
    };
  }, [open]);

  return <>
    <button ref={button} type="button" className={`sv-nav__more${current ? ' active' : ''}`} aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen((value) => !value)} onMouseEnter={(event) => onHover(event.currentTarget)}
      onFocus={(event) => onHover(event.currentTarget)} onBlur={onLeave}>
      {current ? current[1] : 'เครื่องมือ'} <ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div ref={menu} className="sv-tools" role="menu" style={place}>
      {tools.map(([path, label, hint]) => <NavLink key={path} to={path} role="menuitem" onClick={() => setOpen(false)}>
        <b>{label}</b><small>{hint}</small>
      </NavLink>)}
    </div>}
  </>;
}
