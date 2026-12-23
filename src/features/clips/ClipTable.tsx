import { useMemo, useState, type ReactNode } from 'react';
import type { LazyViewerGuess, Observation } from '../../api';
import { amount, durationText, watchedText } from '../../lib/clipMetrics';
import { Meter, SortHeader, SortSelect, useFlipRows } from '../home/HomeParts';
import { barShare, nextSort, sortRows, type SortState } from '../home/homeTable';
import { ClipCover } from './ClipCover';
import { clipAnalysis, unmarked } from './clipAnalysis';
import '../../styles/sight-data.css';

type Clip = Observation & { analysis: { text: string; lazy_viewer: LazyViewerGuess | null } | null };
export type ClipRow<T extends Clip = Clip> = {
  clip: T; views: number | null; sales: number | null; revenue: number | null; /** items sold per 1,000 views */ rate: number | null;
  seller?: boolean; watched?: boolean;
};
type Key = 'views' | 'sales' | 'revenue' | 'rate';

export function ClipMarks({ row }: { row: ClipRow }) {
  return <>{row.seller && <span className="clip-mark">ขายเก่งที่สุด</span>}{row.watched && <span className="clip-mark" data-kind="watched">คนดูมากที่สุด</span>}</>;
}

/** A round's clips side by side: each one's figures, and under them the hook, the strong points and how long the AI thinks people watch. */
export function ClipTable<T extends Clip>({ rows, brand, onOpen }: { rows: ClipRow<T>[]; brand: string; onOpen: (clip: T) => void }) {
  const [sort, setSort] = useState<SortState<Key>>(null);
  const sorted = useMemo(() => sort ? sortRows(rows, (row) => row[sort.key], sort.direction) : rows, [rows, sort]);
  const body = useFlipRows(sorted.map((row) => row.clip.id).join('|'));
  const header = (key: Key, label: string, hint: string) => <SortHeader label={label} column={key} sort={sort} align="end" hint={hint} onSort={(column) => setSort((current) => nextSort(current, column))} />;
  const figure = (key: Key, label: string, row: ClipRow<T>, text: string) => <td data-align="end" data-label={label}>
    <strong title={row[key]?.toLocaleString('th-TH')}>{text}</strong><Meter share={barShare(row[key], Math.max(0, ...rows.map((item) => item[key] ?? 0)))} /></td>;

  return <><SortSelect sort={sort} onChange={setSort} unsorted="อันดับจากต้นทาง" columns={[
    { key: 'views', label: 'ยอดวิว' }, { key: 'sales', label: 'ยอดขาย' }, { key: 'revenue', label: 'รายได้' }, { key: 'rate', label: 'ขายต่อพันวิว' }]} />
    <table className="sv-brands clip-table">
      <caption className="sr-only">เปรียบเทียบคลิปของ {brand} จากรอบล่าสุด: ยอดวิว ยอดขาย รายได้ และชิ้นที่ขายได้ต่อ 1,000 วิว ใต้ตัวเลขเป็น Hook และจุดเด่นที่ AI อ่านจากคลิป</caption>
      <thead><tr><th scope="col">คลิป</th>
        {header('views', 'ยอดวิว', 'เรียงตามยอดวิว')}{header('sales', 'ยอดขาย (ชิ้น)', 'เรียงตามจำนวนชิ้นที่ขายได้')}{header('revenue', 'รายได้ (บาท)', 'เรียงตามรายได้')}
        {header('rate', 'ขายต่อพันวิว', 'ชิ้นที่ขายได้ต่อ 1,000 วิว ยิ่งมากยิ่งเปลี่ยนคนดูเป็นคนซื้อได้ดี')}</tr></thead>
      <tbody ref={body}>{sorted.map((row) => {
        const { clip } = row;
        const analysis = clipAnalysis(clip.analysis?.text || '');
        const guess = clip.analysis?.lazy_viewer;
        const read: [string, ReactNode][] = [['Hook ต้นคลิป · AI', unmarked(analysis.hook)], ['จุดเด่น · AI', unmarked(analysis.highlights)],
          ['คนน่าจะดูนาน · AI', guess && `${watchedText(guess.seconds, clip.duration_seconds)} อยากซื้อ ${guess.buy}/10\n${guess.reason}`]];
        const found = read.filter(([, text]) => text);
        // The clip's button is the way in for the keyboard; the rest of the two rows is only a bigger target for the mouse.
        return [<tr key={clip.id} className="sv-brands__row" data-flip={clip.id} onClick={() => onOpen(clip)}>
          <th scope="row"><button type="button" className="clip-table__open" onClick={(event) => { event.stopPropagation(); onOpen(clip); }}>
            <ClipCover item={clip} className={`clip-report__cover clip-report__thumb clip-tint-${clip.clip_rank % 5}`} />
            <span><span className="clip-report__rank">คลิป {String(clip.clip_rank).padStart(2, '0')}<ClipMarks row={row} /></span>
              <b>{clip.title || 'คลิปไม่มีชื่อ'}</b>
              <small>{[clip.creator, clip.duration_seconds && `ยาว ${durationText(clip.duration_seconds)}`, clip.is_ad && 'โฆษณา'].filter(Boolean).join(' · ')}</small></span>
          </button></th>
          {figure('views', 'ยอดวิว', row, amount(clip.views))}{figure('sales', 'ยอดขาย (ชิ้น)', row, amount(clip.sales))}{figure('revenue', 'รายได้ (บาท)', row, amount(clip.revenue))}
          {figure('rate', 'ขายต่อพันวิว', row, row.rate == null ? '—' : row.rate.toLocaleString('th-TH', { maximumFractionDigits: 1 }))}
        </tr>, <tr key={`${clip.id}-read`} className="clip-table__read" data-flip={`${clip.id}-read`} onClick={() => onOpen(clip)}><td colSpan={5}>
          {found.length ? <dl>{found.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>
            : <p>{clip.analysis ? 'รายงานของคลิปนี้ไม่มีส่วน Hook และจุดเด่น' : 'รอบนี้ยังไม่มีบทวิเคราะห์คลิป'}</p>}</td></tr>];
      })}</tbody>
    </table></>;
}
