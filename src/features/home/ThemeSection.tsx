import { ChevronDown, Clapperboard, Lightbulb, Megaphone, Quote } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatDay } from '../../lib/presentation';
import { themeIdeaBlocks } from '../clips/clipAnalysis';
import { Meter } from './HomeParts';
import { barShare, rankThemes, shortNumber } from './homeTable';
import '../../styles/sight-data.css';

type ThemeSource = {
  brand_id: number; brand_name: string; run_id: string; run_date: string;
  selection_date_range: [string, string] | null; summary: string;
};
export type ThemeHook = { text: string; clip_id: number; views: number | null; brand_name: string; run_id: string };
export type HomeTheme = {
  key: string; name: string; description: string; clip_count: number; brand_count: number; brands: string[];
  median_views: number | null; views_count: number;
  sales_per_1000_views?: number | null; rated_count?: number; hooks: ThemeHook[];
  example: (ThemeSource & { clip_id: number; clip_title: string; idea: string; idea_line: string }) | null;
  clips: { id: number; title: string; views: number | null; sales?: number | null; cover?: string; hook_line: string; sources: ThemeSource[] }[];
};

const EVIDENCE_PREVIEW = 6;

/** How clips open, best seller first. Rows open to the hooks, the idea and every clip behind the figure. */
export function ThemeRows({ themes }: { themes: HomeTheme[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const { bySales, ranked, value } = rankThemes(themes);
  const max = Math.max(0, ...themes.map((theme) => value(theme) ?? 0));
  return <ol className="sv-themes__list">{ranked.map((theme, index) => {
    const figure = value(theme), expanded = open === theme.key, detailId = `theme-detail-${index}`;
    const count = bySales ? theme.rated_count : theme.views_count;
    return <li key={theme.key}>
      <div className="sv-theme">
        <div><h3>{theme.name}</h3><p>{theme.description}</p>
          <button type="button" aria-expanded={expanded} aria-controls={detailId} aria-label={`${expanded ? 'ซ่อน' : 'ดู'} Hook และไอเดียของธีม ${theme.name}`} onClick={() => setOpen(expanded ? null : theme.key)}>
            {expanded ? 'ซ่อน' : 'ดู'} Hook และไอเดีย<ChevronDown size={16} aria-hidden="true" /></button></div>
        <div><strong>{figure == null ? 'ยังไม่มีตัวเลข' : bySales ? `${figure.toLocaleString('th-TH', { maximumFractionDigits: 2 })} ชิ้น` : `${shortNumber(figure)} วิว`}</strong>
          {figure != null && <span> จาก {count} คลิป{theme.clip_count > count! && ` (ในธีมมี ${theme.clip_count})`}</span>}
          <Meter share={barShare(figure, max)} /></div>
        <div className="sv-minis">{theme.clips.slice(0, 3).map((clip) => <Link key={clip.id} to={`/clips/${clip.id}`} title={clip.title} aria-label={clip.title || 'คลิปไม่มีชื่อ'}><Cover url={clip.cover} /></Link>)}</div>
      </div>
      <div id={detailId} hidden={!expanded}>{expanded &&
              <div className="lux-detail-grid lux-detail-grid--theme">
                <section>
                  <h3><Megaphone size={15} aria-hidden="true" /> Hook ที่วิวสูงสุด (แบรนด์ละ 1 คลิป)</h3>
                  {theme.hooks.length ? <ul className="lux-hooks">{theme.hooks.map((hook) => <li key={hook.clip_id}>
                    {hook.text}
                    <small className="lux-muted"> — <Link className="lux-link" to={`/clips/${hook.clip_id}?report=run:${hook.run_id}`}>
                      {hook.brand_name}{hook.views != null && ` · ${hook.views.toLocaleString('th-TH')} วิว`}</Link></small>
                  </li>)}</ul> : <p className="lux-muted">ยังไม่พบ Hook ที่อ่านได้</p>}
                  <p className="lux-muted">แบรนด์ที่ใช้: {theme.brands.join(', ')}</p>
                </section>
                <section>
                  <h3><Lightbulb size={15} aria-hidden="true" /> ไอเดียต่อยอดจาก AI</h3>
                  {theme.example?.idea ? themeIdeaBlocks(theme.example.idea).map((block, i) => block.kind === 'steps'
                    ? <div key={i} className="lux-steps"><span>{block.label}</span>
                      <ol>{block.steps.map((step, stepIndex) => <li key={stepIndex}>{step}</li>)}</ol></div>
                    : <p key={i}>{block.text}</p>)
                    : <p className="lux-muted">รายงานยังไม่มีไอเดียต่อยอด</p>}
                  {theme.example && <p className="lux-muted">จากคลิป {theme.example.brand_name} · รอบ {formatDate(theme.example.run_date)}
                    {' · '}<Link className="lux-link" to={`/clips/${theme.example.clip_id}?report=run:${theme.example.run_id}`}>ดูคลิปและรายงานต้นทาง →</Link></p>}
                </section>
                <section>
                  <h3><Clapperboard size={15} aria-hidden="true" /> คลิปในธีมนี้ ({theme.clips.length}) · เรียงตามยอดวิว</h3>
                  <Evidence clips={theme.clips} />
                </section>
              </div>}</div>
    </li>;
  })}</ol>;
}

function Cover({ url }: { url?: string }) {
  const [broken, setBroken] = useState(false);
  return url && !broken ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
    : <span><Clapperboard size={20} aria-hidden="true" /></span>;
}

/** Clips in a theme, most viewed first; long lists show a preview and expand on demand. */
function Evidence({ clips }: { clips: HomeTheme['clips'] }) {
  const [all, setAll] = useState(false);
  const shown = all ? clips : clips.slice(0, EVIDENCE_PREVIEW);
  return <>
    <ol className="lux-evidence">{shown.map((clip) => <li key={clip.id}>
      <Link to={`/clips/${clip.id}`}>{clip.title || 'คลิปไม่มีชื่อ'}</Link>
      {clip.views != null && <span className="lux-evidence__views">{clip.views.toLocaleString('th-TH')} วิว</span>}
      {clip.hook_line && <p className="lux-muted">เปิดด้วย: {clip.hook_line}</p>}
      {clip.sources.map((source) => <details key={`${source.brand_id}-${source.run_id}`}>
        <summary>{source.brand_name} · รอบ {formatDate(source.run_date)}</summary>
        <p className="lux-muted">ช่วงเลือกคลิป: {source.selection_date_range
          ? `${formatDay(source.selection_date_range[0])} – ${formatDay(source.selection_date_range[1])}` : 'ไม่ทราบ'}</p>
        {source.summary && <p><Quote size={12} aria-hidden="true" /> {source.summary}</p>}
      </details>)}
    </li>)}</ol>
    {clips.length > EVIDENCE_PREVIEW && <button type="button" className="lux-more" aria-expanded={all}
      onClick={() => setAll((value) => !value)}>
      {all ? 'ย่อรายการ' : `ดูอีก ${clips.length - EVIDENCE_PREVIEW} คลิป`}
    </button>}
  </>;
}
