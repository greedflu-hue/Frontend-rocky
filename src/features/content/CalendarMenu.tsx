import { useRef, useState } from 'react';
import { Bell, BookOpen, CalendarClock, FileUp, MoreHorizontal } from 'lucide-react';
import { useMenu } from '../../lib/useMenu';

export type Tool = 'import' | 'notify' | 'schedule' | 'persona';

/** What the calendar needs now and then, out of the way of the daily work. */
export function CalendarMenu({ operator, onPick }: { operator: boolean; onPick: (tool: Tool) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useMenu(open, () => setOpen(false), button, menu);
  const tools: [Tool, string, typeof Bell][] = [['import', 'นำเข้าจาก Excel', FileUp], ...operator ? [['notify', 'ส่งแจ้งเตือนทีม', Bell], ['schedule', 'กำหนดส่งและการเตือน', CalendarClock]] as [Tool, string, typeof Bell][] : [],
    ['persona', 'Brand Persona', BookOpen]];
  return <div className="content-tools">
    <button ref={button} type="button" className="btn" aria-label="เครื่องมือเพิ่มเติม" title="เครื่องมือเพิ่มเติม" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><MoreHorizontal size={20} aria-hidden="true" /></button>
    {open && <div ref={menu} className="sv-menu" role="menu" aria-label="เครื่องมือเพิ่มเติม">{tools.map(([tool, label, Icon]) =>
      <button key={tool} type="button" role="menuitem" onClick={() => { button.current?.focus(); setOpen(false); onPick(tool); }}><Icon size={16} aria-hidden="true" />{label}</button>)}</div>}
  </div>;
}
