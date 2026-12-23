import { BookOpenText, CalendarDays, FileText, House, Scale, Store, type LucideIcon } from 'lucide-react';

/** A link on the main bar, or with `more` in the dropdown at its end; `wide` ones move there on phones, where six do not fit. Several pages show as tabs under the bar. */
export type Section = { label: string; icon?: LucideIcon; more?: true; wide?: true; team?: true; pages: readonly (readonly [path: string, label: string])[] };
/** `team` pages are for the content team and operators only. */
const sections: Section[] = [
  { label: 'Home', icon: House, pages: [['/', 'หน้าแรก']] },
  { label: 'Our Brand', icon: Store, wide: true, team: true, pages: [['/brands', 'Our Brand']] },
  { label: 'Report', icon: BookOpenText, pages: [['/clip-report', 'รายงานคลิป']] },
  { label: 'Compare', icon: Scale, pages: [['/compare', 'เปรียบเทียบแบรนด์']] },
  { label: 'Calendar', icon: CalendarDays, team: true, pages: [['/content', 'ปฏิทิน']] },
  { label: 'Brief', icon: FileText, team: true, pages: [['/briefs', 'บรีฟ']] },
  { label: 'คลังคลิป', more: true, pages: [['/clips', 'คลังคลิป']] },
  { label: 'บทสรุป AI', more: true, pages: [['/brand-summary', 'สรุปทีละแบรนด์'], ['/brand-comparisons', 'วิเคราะห์หลายแบรนด์']] },
  { label: 'ติดตามผล', more: true, pages: [['/tracking', 'ติดตามคลิป']] },
  { label: 'ดึงข้อมูล', more: true, pages: [['/runs', 'ดึงข้อมูล']] },
];

export const sectionsFor = (team: boolean) => sections.filter((section) => team || !section.team);
export const onPage = (path: string, pathname: string) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`));
export const currentSection = (list: Section[], pathname: string) => list.find((section) => section.pages.some(([path]) => onPage(path, pathname)));
