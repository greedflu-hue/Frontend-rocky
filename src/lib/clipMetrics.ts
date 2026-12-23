const englishScales: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };
const thaiScales = [[1e6, 'ล้าน'], [1e5, 'แสน'], [1e4, 'หมื่น'], [1e3, 'พัน']] as const;

/** Kalodata writes the same figure as "344.61k" or "3.45แสน" depending on the round, so English scales become Thai ones. */
function thaiScaled(digits: string, scale: string): [string, string] {
  const value = Number(digits.replaceAll(',', '')) * englishScales[scale.toLowerCase()];
  // From 0.9995 of a unit the figure would round up to "10" of the smaller one.
  const [size, name] = thaiScales.find(([unit]) => value >= unit * 0.9995) ?? [1, ''];
  return [(value / size).toLocaleString('th-TH', { maximumFractionDigits: 2 }), name];
}

/** A Kalodata figure with even spacing and its unit: "3.88พัน" → "3.88 พันชิ้น", "1131" → "1,131 ชิ้น", "1.54m" → "1.54 ล้านวิว". */
export function amount(raw: string | null | undefined, unit = ''): string {
  const value = raw?.trim();
  if (!value) return '—';
  const match = /^(฿?)\s*([\d,]+(?:\.\d+)?)\s*(\D*)$/.exec(value);
  if (!match) return value;
  const baht = match[1];
  const [digits, scale] = /^[kmb]$/i.test(match[3].trim()) ? thaiScaled(match[2], match[3].trim()) : [match[2], match[3]];
  const number = scale ? digits : Number(digits.replaceAll(',', '')).toLocaleString('th-TH');
  if (/^[A-Za-z]+$/.test(scale)) return `${baht}${digits}${scale}${unit && ` ${unit}`}`;
  return `${baht}${number}${(scale && scale.trim() !== '%') || unit ? ' ' : ''}${scale.trim()}${unit}`;
}

/** The same figure as a plain number, for sorting and comparing: "฿180.73K" → 180730. Null when it is not a single number. */
export function amountNumber(raw: string | null | undefined): number | null {
  const match = /^฿?\s*([\d,]+(?:\.\d+)?)\s*(k|m|b|พัน|หมื่น|แสน|ล้าน)?$/i.exec(raw?.trim() ?? '');
  if (!match) return null;
  const scale = match[2] ? englishScales[match[2].toLowerCase()] ?? thaiScales.find(([, name]) => name === match[2])![0] : 1;
  return Math.round(Number(match[1].replaceAll(',', '')) * scale * 100) / 100;
}

/** What one item costs, written out in full: "฿3.00พัน" → "฿3,000". Anything that is not a single price stays as `amount` shows it. */
export function price(raw: string | null | undefined): string {
  const match = /^฿?\s*([\d,]+(?:\.\d+)?)\s*(k|m|พัน|หมื่น|แสน|ล้าน)$/i.exec(raw?.trim() ?? '');
  if (!match) return amount(raw);
  const scale = englishScales[match[2].toLowerCase()] ?? thaiScales.find(([, name]) => name === match[2])![0];
  return `฿${(Number(match[1].replaceAll(',', '')) * scale).toLocaleString('th-TH', { maximumFractionDigits: 0 })}`;
}

/** "17 วินาที", "2 นาที 34 วินาที" */
export function durationText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return [minutes && `${minutes} นาที`, (rest || !minutes) && `${rest} วินาที`].filter(Boolean).join(' ');
}

/** "12 จาก 47 วินาที (26%)"; replays can take it past 100%. */
export function watchedText(seconds: number, length?: number | null): string {
  return length ? `${seconds} จาก ${length} วินาที (${Math.round(seconds / length * 100)}%)` : `${seconds} วินาที`;
}

/** "17 วิ. – 2:34 นาที", or nothing when every clip is equally long. */
export function durationRange(shortest?: number | null, longest?: number | null): string {
  return shortest && longest && shortest !== longest ? `${durationBadge(shortest)} – ${durationBadge(longest)}` : '';
}

/** Short form for the badge on a cover: "17 วิ.", "2:34 นาที" */
export function durationBadge(seconds: number): string {
  return seconds < 60 ? `${seconds} วิ.` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} นาที`;
}
