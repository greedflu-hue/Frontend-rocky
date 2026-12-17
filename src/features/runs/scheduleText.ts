/** Weekdays as the server counts them: 0 is Monday. */
export const weekdays = [
  ['จ.', 'จันทร์'], ['อ.', 'อังคาร'], ['พ.', 'พุธ'], ['พฤ.', 'พฤหัสบดี'], ['ศ.', 'ศุกร์'], ['ส.', 'เสาร์'], ['อา.', 'อาทิตย์'],
] as const;

export function weekdayText(days: number[]): string {
  const chosen = weekdays.filter((_, day) => days.includes(day));
  if (chosen.length === 7) return 'ทุกวัน';
  if (chosen.length === 5 && !days.includes(5) && !days.includes(6)) return 'วันจันทร์–ศุกร์';
  return (chosen.length === 1 ? 'ทุกวัน' : 'วัน') + chosen.map(([, name]) => name).join(' ');
}
