/** A Kalodata figure with even spacing and its unit: "3.88พัน" → "3.88 พันชิ้น", "1131" → "1,131 ชิ้น". */
export function amount(raw: string | null | undefined, unit = ''): string {
  const value = raw?.trim();
  if (!value) return '—';
  const match = /^(฿?)\s*([\d,]+(?:\.\d+)?)\s*(\D*)$/.exec(value);
  if (!match) return value;
  const [, baht, digits, scale] = match;
  const number = scale ? digits : Number(digits.replaceAll(',', '')).toLocaleString('th-TH');
  if (/^[A-Za-z]+$/.test(scale)) return `${baht}${digits}${scale}${unit && ` ${unit}`}`;
  return `${baht}${number}${(scale && scale.trim() !== '%') || unit ? ' ' : ''}${scale.trim()}${unit}`;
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
