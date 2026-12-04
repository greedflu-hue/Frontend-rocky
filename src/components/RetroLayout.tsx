import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import type { User } from '../api';
import '../styles/retro-theme.css';
import '../styles/retro-home.css';
import '../styles/retro-comparison.css';
import '../styles/retro-summary.css';

const navigation = [
  ['/', 'หน้าแรก'], ['/runs', 'รอบการทำงาน'], ['/clips', 'คลังคลิป'],
  ['/brand-summary', 'สรุปแบรนด์'], ['/brand-comparisons', 'บทวิเคราะห์รวม'], ['/tracking', 'ติดตามคลิป'],
] as const;

export function RetroLayout({ user, onLogout, error, children }: {
  user: User;
  onLogout: () => void;
  error: string;
  children: ReactNode;
}) {
  return <div className="retro retro-home">
    <a className="skip" href="#home-main">ข้ามไปที่เนื้อหา</a>
    <header className="topbar">
      <Link className="home-brand" to="/"><span className="home-logo" aria-hidden="true" />KaloSight</Link>
      <nav className="nav" aria-label="เมนูหลัก">
        {navigation.map(([path, label]) => <NavLink key={path} to={path} end={path === '/'}>{label}</NavLink>)}
        <button type="button" className="btn btn--dark" onClick={onLogout} aria-label={`ออกจากระบบ ${user.username}`}>ออกจากระบบ</button>
      </nav>
    </header>
    <main id="home-main">
      {error && <div className="home-wrap home-alert"><div className="alert alert--error" role="alert">{error}</div></div>}
      {children}
    </main>
    <footer className="home-note">
      <div className="home-wrap">รายงาน AI ต้องตรวจตัวเลข หลักฐาน และข้อสันนิษฐานก่อนนำไปใช้ ยอดวิวไม่ใช่ยอดขาย และข้อมูลชุดนี้ยังพิสูจน์เหตุและผลไม่ได้</div>
    </footer>
  </div>;
}
