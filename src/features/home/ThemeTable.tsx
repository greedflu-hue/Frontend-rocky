import { ChevronDown, Clapperboard, Lightbulb, Megaphone, Quote } from 'lucide-react';
import { Fragment, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ScrollHint } from '../../components/ScrollHint';
import { formatDate, formatDay } from '../../lib/presentation';
import { themeIdeaBlocks } from '../clips/clipAnalysis';
import { DataBar, DetailRow, SkeletonRows, SortHeader, SortSelect, useFlipRows } from './HomeParts';
import { barShare, nextSort, shortNumber, sortRows, type SortState } from './homeTable';

type ThemeSource = {
  brand_id: number; brand_name: string; run_id: string; run_date: string;
  selection_date_range: [string, string] | null; summary: string;
};
export type ThemeHook = { text: string; clip_id: number; views: number | null; brand_name: string; run_id: string };
export type HomeTheme = {
  key: string; name: string; description: string; clip_count: number; brand_count: number; brands: string[];
  median_views: number | null; views_count: number; hooks: ThemeHook[];
  example: (ThemeSource & { clip_id: number; clip_title: string; idea: string; idea_line: string }) | null;
  clips: { id: number; title: string; views: number | null; hook_line: string; sources: ThemeSource[] }[];
};

type SortKey = 'name' | 'clips' | 'views';
const COLUMNS = 7;
const EVIDENCE_PREVIEW = 6;

export function ThemeTable({ themes, loading }: { themes: HomeTheme[]; loading: boolean }) {
  const [sort, setSort] = useState<SortState<SortKey>>(null);
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => !sort ? themes : sortRows(themes, {
    name: (theme: HomeTheme) => theme.name,
    clips: (theme: HomeTheme) => theme.clip_count,
    views: (theme: HomeTheme) => theme.median_views,
  }[sort.key], sort.direction), [themes, sort]);
  const maxClips = Math.max(0, ...themes.map((theme) => theme.clip_count));
  const maxViews = Math.max(0, ...themes.map((theme) => theme.median_views ?? 0));
  const body = useFlipRows([...rows.map((theme) => theme.key), open].join('|'));
  const onSort = (key: SortKey) => setSort((current) => nextSort(current, key, key === 'name' ? 'asc' : 'desc'));

  return <><SortSelect sort={sort} onChange={setSort} columns={[
    { key: 'name', label: 'ชื่อธีม', first: 'asc' }, { key: 'clips', label: 'จำนวนคลิป' }, { key: 'views', label: 'วิวกลาง/คลิป' },
  ]} />
  <ScrollHint><div className="lux-table-wrap" role="region" aria-label="ตารางสรุปธีมจากคลิป เลื่อนแนวนอนได้" tabIndex={0}>
    <table className="lux-table lux-theme-table">
      <caption className="sr-only">สรุปธีมตามวิธีเปิดคลิป: จำนวนคลิปและแบรนด์ ยอดวิวกลางต่อคลิป ตัวอย่าง Hook จริง และไอเดียที่ลองทำต่อได้ กดแถวเพื่อดูหลักฐาน</caption>
      <colgroup><col className="c-rank" /><col className="c-theme" /><col className="c-reach" /><col className="c-num" />
        <col className="c-text" /><col className="c-text" /><col className="c-toggle" /></colgroup>
      <thead><tr>
        <th scope="col" className="lux-rank-head"><span className="sr-only">ลำดับ</span>#</th>
        <SortHeader label="วิธีเปิดคลิป" column="name" sort={sort} onSort={onSort} hint="เรียงตามชื่อธีม" />
        <SortHeader label="ใช้กันแค่ไหน" column="clips" sort={sort} onSort={onSort} hint="เรียงตามจำนวนคลิปที่เปิดแบบนี้" />
        <SortHeader label="วิวกลาง/คลิป" column="views" sort={sort} onSort={onSort} align="end"
          hint="เรียงตามยอดวิวกลาง (median) ของคลิปในธีม ไม่ถูกดึงด้วยคลิปไวรัลคลิปเดียว" />
        <th scope="col">ตัวอย่าง Hook ที่ใช้จริง</th>
        <th scope="col">ลองทำต่อ</th>
        <th scope="col"><span className="sr-only">รายละเอียด</span></th>
      </tr></thead>
      <tbody ref={body}>
        {loading && <SkeletonRows rows={4} columns={COLUMNS} />}
        {rows.map((theme, index) => {
          const expanded = open === theme.key;
          const detailId = `theme-detail-${index}`;
          const [topHook] = theme.hooks;
          const toggle = () => setOpen(expanded ? null : theme.key);
          return <Fragment key={theme.key}>
            <tr className="lux-row" data-open={expanded} data-flip={`row-${theme.key}`} style={{ '--i': index } as CSSProperties}
              onClick={(event) => { if (!(event.target as HTMLElement).closest('a, button')) toggle(); }}>
              <td className="lux-rank">{String(index + 1).padStart(2, '0')}</td>
              <th scope="row" className="lux-theme">
                <span className="lux-theme__name">{theme.name}</span>
                <small className="lux-theme__desc">{theme.description}</small>
              </th>
              <td className="lux-reach" data-label="ใช้กันแค่ไหน">
                <span className="lux-reach__nums"><strong>{theme.clip_count}</strong> คลิป <span aria-hidden="true">·</span> <strong>{theme.brand_count}</strong> แบรนด์</span>
                <DataBar share={barShare(theme.clip_count, maxClips)} />
              </td>
              <td className="lux-metric" data-align="end" data-label="วิวกลาง/คลิป">
                <strong title={theme.median_views?.toLocaleString('th-TH')}>{shortNumber(theme.median_views)}</strong>
                <DataBar share={barShare(theme.median_views, maxViews)} />
                <small>จาก {theme.views_count}/{theme.clip_count} คลิป</small>
              </td>
              <td className="lux-text lux-text--hook" data-label="ตัวอย่าง Hook ที่ใช้จริง">{topHook
                ? <><p className="lux-clamp">{topHook.text}</p>
                  <small className="lux-muted">{topHook.brand_name}{topHook.views != null && ` · ${shortNumber(topHook.views)} วิว`}</small></>
                : <span className="lux-muted">ยังไม่พบ Hook ที่อ่านได้</span>}</td>
              <td className="lux-text lux-text--idea" data-label="ลองทำต่อ">{theme.example?.idea_line
                ? <p className="lux-clamp lux-idea-line">{theme.example.idea_line}</p>
                : <span className="lux-muted">รายงานยังไม่มีไอเดียต่อยอด</span>}</td>
              <td className="lux-toggle-cell">
                <button type="button" className="lux-toggle" aria-expanded={expanded} aria-controls={detailId}
                  aria-label={`${expanded ? 'ซ่อน' : 'ดู'}รายละเอียดธีม ${theme.name}`} onClick={toggle}>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              </td>
            </tr>
            <DetailRow id={detailId} open={expanded} colSpan={COLUMNS} flipKey={`detail-${theme.key}`}>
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
              </div>
            </DetailRow>
          </Fragment>;
        })}
      </tbody>
    </table>
  </div></ScrollHint></>;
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
