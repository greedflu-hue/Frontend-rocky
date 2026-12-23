import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, type ClipPage } from '../api';
import type { Section } from '../lib/navigation';
import { readCache } from '../lib/tabCache';

function Sheet({ label, className = '', onClose, children }: { label: string; className?: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className={`sv-sheet ${className}`} aria-label={label} onClose={onClose}
    onClick={(event) => { const target = event.target as HTMLElement; if (target === event.currentTarget || target.closest('a')) dialog.current?.close(); }}>
    {children}</dialog>;
}

const pagesOf = (sections: Section[], operator: boolean) => [...sections.flatMap((section) => section.pages), ...(operator ? [['/members', 'จัดการสมาชิก'] as const] : [])];

/** The pages that are not on the phone's bottom bar. */
export function MoreMenu({ sections, operator, onClose }: { sections: Section[]; operator: boolean; onClose: () => void }) {
  return <Sheet label="เมนูเพิ่มเติม" onClose={onClose}>
    <h2>เมนูเพิ่มเติม</h2>
    <ul className="sv-sheet__pages">{pagesOf(sections.filter(({ more, wide }) => more || wide), operator).map(([path, label]) => <li key={path}><Link to={path}>{label}</Link></li>)}</ul>
  </Sheet>;
}

type Hit = { to: string; name: string; kind: string };
const brandHit = (name: string): Hit => ({ to: `/clips?brand=${encodeURIComponent(name)}`, name, kind: 'แบรนด์' });

/** Finds pages, brands and clips. Arrow keys move through the results and Enter opens the first. */
export function SearchDialog({ sections, operator, onClose }: { sections: Section[]; operator: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [brands, setBrands] = useState(() => readCache<{ brands: { brand_name: string }[] }>('brands')?.brands.map((brand) => brand.brand_name) ?? []);
  const [clips, setClips] = useState<{ query: string; hits: Hit[]; failed?: boolean }>({ query: '', hits: [] });
  const list = useRef<HTMLUListElement>(null);
  const query = text.trim();
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const search = (hits: Hit[], failed?: boolean) => { if (!controller.signal.aborted) setClips({ query, hits, failed }); };
      api<ClipPage>(`clips/?q=${encodeURIComponent(query)}`, { signal: controller.signal }).then((page) => {
        if (controller.signal.aborted) return;
        setBrands((known) => known.length ? known : page.brands);
        const seen = new Map(page.results.map((clip) => [clip.clip_id, clip]));
        search(query ? [...seen.values()].slice(0, 6).map((clip) => ({ to: `/clips/${clip.clip_id}`, name: clip.title || 'คลิปไม่มีชื่อ', kind: clip.brand })) : []);
      }).catch(() => search([], true));
    }, query ? 250 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query]);

  const fits = (name: string) => name.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  const pages = pagesOf(sections, operator).filter(([, label]) => fits(label)).map(([to, name]): Hit => ({ to, name, kind: 'หน้า' }));
  const waiting = clips.query !== query;
  const hits = query ? [...brands.filter(fits).slice(0, 5).map(brandHit), ...pages.slice(0, 4), ...(waiting ? [] : clips.hits)] : pages;
  return <Sheet label="ค้นหา" className="sv-find" onClose={onClose}>
    <div onKeyDown={(event) => {
      const links = [...list.current?.querySelectorAll('a') ?? []], at = links.indexOf(document.activeElement as HTMLAnchorElement);
      if (event.key === 'Enter' && at < 0) { event.preventDefault(); links[0]?.click(); }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      if (event.key === 'ArrowUp' && at <= 0) event.currentTarget.querySelector('input')?.focus();
      else links[Math.min(links.length - 1, event.key === 'ArrowDown' ? at + 1 : at - 1)]?.focus();
    }}>
      <label className="sv-find__box"><Search size={20} aria-hidden="true" /><span className="sr-only">ค้นหา</span>
        <input type="search" autoFocus value={text} placeholder="ค้นหาแบรนด์ คลิป หรือหน้า" autoComplete="off" onChange={(event) => setText(event.target.value)} />
      </label>
      <ul ref={list}>{hits.map((hit) => <li key={hit.to + hit.name}><Link to={hit.to}><span>{hit.name}</span><small>{hit.kind}</small></Link></li>)}</ul>
      <p role="status">{query && (waiting ? 'กำลังค้นหาคลิป…' : clips.failed ? 'ค้นหาคลิปไม่สำเร็จ ลองพิมพ์ใหม่อีกครั้ง' : !hits.length ? 'ไม่พบผลลัพธ์ ลองคำที่สั้นลง' : '')}</p>
    </div>
    <button type="button" className="sv-sheet__close" aria-label="ปิดการค้นหา" onClick={(event) => event.currentTarget.closest('dialog')?.close()}><X size={20} aria-hidden="true" /></button>
  </Sheet>;
}
