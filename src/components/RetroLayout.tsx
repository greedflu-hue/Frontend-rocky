import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUp, ChevronDown, Menu, Search } from 'lucide-react';
import { Link, useLocation, type NavigationType } from 'react-router-dom';
import type { User } from '../api';
import { NoticeBell, SiteReminder, useOverview } from '../features/content/Reminder';
import { currentSection, onPage, sectionsFor, type Section } from '../lib/navigation';
import { useMenu } from '../lib/useMenu';
import { AccountMenu } from './AccountMenu';
import { MoreMenu, SearchDialog } from './SiteDialogs';
import '../styles/retro-theme.css';
import '../styles/retro-home.css';
import '../styles/retro-comparison.css';
import '../styles/retro-summary.css';
import '../styles/luxury-home.css';
import '../styles/sv-shell.css';

/** The pages that do not fit the five main links. */
function MorePages({ sections, pathname }: { sections: Section[]; pathname: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useMenu(open, () => setOpen(false), button, menu);
  const pages = sections.flatMap((section) => section.pages);
  return <div className="sv-more">
    <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-current={pages.some(([path]) => onPage(path, pathname)) || undefined}
      onClick={() => setOpen((value) => !value)}>More<ChevronDown size={16} aria-hidden="true" /></button>
    {open && <div ref={menu} className="sv-menu" role="menu" aria-label="เมนูเพิ่มเติม">{pages.map(([path, label]) =>
      <Link key={path} to={path} role="menuitem" aria-current={onPage(path, pathname) ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</Link>)}</div>}
  </div>;
}

export function RetroLayout({ user, arrival, onLogout, error, children }: {
  user: User;
  /** How this page was reached. */
  arrival: NavigationType;
  onLogout: () => void;
  error: string;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const [dialog, setDialog] = useState<'find' | 'more' | null>(null);
  const contentTeam = user.operator || user.creator;
  const overview = useOverview(contentTeam, pathname);
  const sections = sectionsFor(contentTeam);
  const section = currentSection(sections, pathname);
  const main = sections.filter(({ more }) => !more);
  const here = (item: Section) => item === section ? 'page' as const : undefined;

  // A page opened from a link starts at the top; back and forward keep the browser's own position.
  useLayoutEffect(() => { if (arrival !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  useEffect(() => {
    const base = document.title;
    const page = section?.pages.find(([path]) => onPage(path, pathname)) ?? (pathname === '/members' ? ['', 'จัดการสมาชิก'] : pathname.startsWith('/brand/') ? ['', 'รายละเอียดแบรนด์'] : undefined);
    if (page) document.title = `${page[1]} · ShugarVibe Sight`;
    return () => { document.title = base; };
  }, [pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (!document.querySelector('dialog[open]')) setDialog('find');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const [farDown, setFarDown] = useState(false);
  useEffect(() => {
    const onScroll = () => setFarDown(window.scrollY > 600);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);
  const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  const home = pathname === '/';
  return <div className={`retro retro-home workspace-theme${home ? ' luxury-home' : ''}`}>
    <a className="skip" href="#home-main">ข้ามไปที่เนื้อหา</a>
    <header className="sv-header">
      <div className="sv-header__row">
        <Link className="sv-brand" to="/" aria-label="ShugarVibe Sight หน้าแรก">
          <span className="sv-brand__mark" aria-hidden="true"><span>SHU</span><span>GAR</span></span>
          <span className="sv-brand__name">ShugarVibe Sight</span>
        </Link>
        <nav className="sv-nav" aria-label="เมนูหลัก">{main.map((item) =>
          <Link key={item.label} to={item.pages[0][0]} aria-current={here(item)}>{item.label}</Link>)}
          <MorePages sections={sections.filter(({ more }) => more)} pathname={pathname} /></nav>
        <div className="sv-header__user">
          <button type="button" className="sv-header__find" aria-label="ค้นหา" title="ค้นหา (Ctrl K)" onClick={() => setDialog('find')}><Search size={20} aria-hidden="true" /></button>
          {contentTeam && <NoticeBell notices={overview?.notices} />}
          <AccountMenu user={user} onLogout={onLogout} />
        </div>
      </div>
    </header>
    {section && section.pages.length > 1 && <nav className="sv-tabs home-wrap" aria-label={`หน้าในหมวด${section.label}`}>{section.pages.map(([path, label]) =>
      <Link key={path} to={path} aria-current={onPage(path, pathname) ? 'page' : undefined}>{label}</Link>)}</nav>}
    <main id="home-main" key={pathname} className="page-enter">
      {error && <div className="home-wrap home-alert"><div className="alert alert--error" role="alert">{error}</div></div>}
      {pathname !== '/content' && <SiteReminder overview={overview} />}
      {children}
    </main>
    <footer className="home-note">
      <div className="home-wrap">รายงาน AI ต้องตรวจตัวเลข หลักฐาน และข้อสันนิษฐานก่อนนำไปใช้ ยอดวิวไม่ใช่ยอดขาย และข้อมูลชุดนี้ยังพิสูจน์เหตุและผลไม่ได้</div>
    </footer>
    <nav className="sv-bar" aria-label="เมนูล่าง">
      {main.filter(({ wide }) => !wide).map((item) => <Link key={item.label} to={item.pages[0][0]} aria-current={here(item)}>
        {item.icon && <item.icon size={20} aria-hidden="true" />}{item.label}</Link>)}
      <button type="button" aria-haspopup="dialog" aria-current={section?.more || section?.wide} onClick={() => setDialog('more')}><Menu size={20} aria-hidden="true" />More</button>
    </nav>
    {dialog === 'find' && <SearchDialog sections={sections} operator={user.operator} onClose={() => setDialog(null)} />}
    {dialog === 'more' && <MoreMenu sections={sections} operator={user.operator} onClose={() => setDialog(null)} />}
    {farDown && <button type="button" className="sv-to-top" aria-label="กลับขึ้นบนสุด" title="กลับขึ้นบนสุด" onClick={toTop}>
      <ArrowUp size={18} aria-hidden="true" /></button>}
  </div>;
}
