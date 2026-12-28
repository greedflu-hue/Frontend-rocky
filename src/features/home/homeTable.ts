export type SortDirection = 'asc' | 'desc';
export type SortState<K extends string> = { key: K; direction: SortDirection } | null;

/** Sort a copy of rows; empty values (null/undefined/'') always go last, ties keep their original order. */
export function sortRows<T>(rows: T[], value: (row: T) => number | string | null | undefined, direction: SortDirection): T[] {
  const factor = direction === 'asc' ? 1 : -1;
  return rows.map((row, index) => ({ row, index, value: value(row) })).sort((a, b) => {
    const aEmpty = a.value == null || a.value === '';
    const bEmpty = b.value == null || b.value === '';
    if (aEmpty || bEmpty) return aEmpty === bEmpty ? a.index - b.index : aEmpty ? 1 : -1;
    const order = typeof a.value === 'number' && typeof b.value === 'number'
      ? a.value - b.value : String(a.value).localeCompare(String(b.value), 'th');
    return order * factor || a.index - b.index;
  }).map(({ row }) => row);
}

/** Cycle a column: first click uses `first` (numbers: biggest first), second flips it, third clears. */
export function nextSort<K extends string>(current: SortState<K>, key: K, first: SortDirection = 'desc'): SortState<K> {
  if (!current || current.key !== key) return { key, direction: first };
  return current.direction === first ? { key, direction: first === 'desc' ? 'asc' : 'desc' } : null;
}

/** Bar width in percent relative to the largest value; a tiny positive value still shows a sliver. */
export function barShare(value: number | null | undefined, max: number): number {
  if (value == null || !Number.isFinite(value) || value <= 0 || max <= 0) return 0;
  return Math.min(100, Math.max(3, Math.round((value / max) * 100)));
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

export type StatusTone = 'done' | 'working' | 'problem' | 'idle';

export function statusTone(status: string): StatusTone {
  if (status === 'complete' || status === 'analyzed') return 'done';
  if (status === 'queued' || status === 'running') return 'working';
  if (status === 'stalled' || status === 'failed' || status === 'error') return 'problem';
  return 'idle';
}

const compact = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 });

/** Thai-friendly short numbers: 12,400 → "1.2 หมื่น", 3,450,000 → "3.5 ล้าน". */
export function shortNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${compact.format(value / 1_000_000)} ล้าน`;
  if (abs >= 100_000) return `${compact.format(value / 100_000)} แสน`;
  if (abs >= 10_000) return `${compact.format(value / 10_000)} หมื่น`;
  return compact.format(value);
}

/** Items sold per 1,000 views, only when every clip has both numbers so the ratio is not skewed. */
export function itemsPerThousandViews(brand: {
  average_views: number | null; views_count: number; sales_total: number | null; sales_count: number; clip_count: number;
}): number | null {
  const { average_views: views, sales_total: sales, views_count, sales_count, clip_count } = brand;
  if (!views || sales == null || !clip_count || views_count !== clip_count || sales_count !== clip_count) return null;
  return sales * 1000 / (views * views_count);
}

/** Themes by items sold per 1,000 views; by typical views when no theme has sales to compare. */
export function rankThemes<T extends { median_views: number | null; sales_per_1000_views?: number | null }>(themes: T[]) {
  const bySales = themes.some((theme) => theme.sales_per_1000_views != null);
  const value = (theme: T) => bySales ? theme.sales_per_1000_views : theme.median_views;
  return { bySales, value, ranked: sortRows(themes, value, 'desc') };
}

type Rated = Parameters<typeof itemsPerThousandViews>[0];
/** Who turns views into sales best and who is watched most, once two brands have complete figures. */
export function compareVerdict<T extends Rated>(brands: T[]) {
  const rated = sortRows(brands.filter((brand) => itemsPerThousandViews(brand) != null), itemsPerThousandViews, 'desc');
  if (rated.length < 2 || itemsPerThousandViews(rated[0]) === itemsPerThousandViews(rated[1])) return null;
  const [watched] = sortRows(rated, (brand) => brand.average_views, 'desc');
  return { seller: rated[0], last: rated.at(-1)!, watched };
}

/** Why totals of these brands cannot be read against each other; empty when they can. */
export function unevenData(brands: { clip_count: number; date_range?: [string, string] | null; run_date: string | null }[]): string[] {
  const collected = brands.filter((brand) => brand.run_date);
  const differ = (value: (brand: typeof collected[number]) => unknown) => new Set(collected.map(value)).size > 1;
  return [
    differ((brand) => brand.date_range?.join() ?? brand.run_date!.slice(0, 10)) && 'ข้อมูลมาจากคนละช่วงวัน',
    differ((brand) => brand.clip_count) && 'จำนวนคลิปไม่เท่ากัน',
  ].filter((reason) => reason !== false);
}

/** The clip that sold the most per view, among those with both numbers. */
export function bestSeller<T extends { views?: number | null; sales?: number | null }>(clips: T[] | undefined): T | undefined {
  return sortRows((clips ?? []).filter((clip) => clip.views && clip.sales), (clip) => clip.sales! / clip.views!, 'desc')[0];
}

/** Drops the report's scaffolding ("(3 วินาทีแรก):", "- เห็น/ได้ยินอะไร:") so a hook line starts with what happens. */
export function cleanHookLine(line: string): string {
  return line
    .replace(/^\s*\(?\s*\d+\s*วินาทีแรก\s*\)?\s*[:：]?\s*/, '')
    .replace(/^\s*[-•*]\s*/, '')
    .replace(/^\s*(?:สิ่งที่)?เห็น\s*\/\s*ได้ยิน(?:อะไร)?\s*[:：]\s*/, '')
    .trim();
}

/** A queued job that no worker has picked up for this long is reported as stuck. */
export const STALLED_AFTER_MS = 30 * 60_000;

/** Status shown on a brand row: a saved brand analysis wins, then a job stuck in the queue. */
export function rowStatus(row: { status: string; message?: string; job_created_at?: string | null; analysis?: unknown }, now = Date.now()): string {
  if (row.analysis) return 'analyzed';
  // A job an admin cancelled did not fail: nothing went wrong with the data, it was never run.
  if (row.status === 'failed' && /ยกเลิก/.test(row.message ?? '')) return 'cancelled';
  if (row.status === 'queued' && row.job_created_at && now - Date.parse(row.job_created_at) > STALLED_AFTER_MS) return 'stalled';
  return row.status;
}
