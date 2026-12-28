const statuses: Record<string, string> = {
  reported_zero: 'TikTok รายงาน 0 คอมเมนต์',
  skipped: 'ข้ามตามที่เลือก', unavailable_data: 'ยังเก็บข้อมูลไม่ได้', timeout: 'หมดเวลา', blocked: 'ถูกจำกัดการเข้าถึง', empty: 'ไม่มีคอมเมนต์',
  queued: 'รอโปรแกรมบนเครื่องบอท', starting: 'กำลังเปิดเบราว์เซอร์', waiting_login: 'รอล็อกอิน Kalodata ใน Edge',
  scraping: 'กำลังดึงข้อมูลและคลิป', uploading: 'กำลังส่งผลเข้า Supabase', analyzing: 'กำลังวิเคราะห์ด้วย Gemini',
  complete: 'สำเร็จ', partial: 'สำเร็จบางส่วน', failed: 'ยังไม่สำเร็จ', stopped: 'หยุดแล้ว',
  stored: 'พร้อม', pending: 'รอดำเนินการ', retrying: 'รอลองใหม่', unavailable: 'ไม่มีไฟล์', running: 'กำลังทำงาน',
};
const date = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });
const day = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });
export const formatDate = (value: string) => date.format(new Date(value));
export function formatDay(value: string) {
  const parsed = new Date(value + 'T00:00:00+07:00');
  return Number.isNaN(parsed.getTime()) ? value : day.format(parsed);
}
/** Two days as one range, naming a shared month or year once. */
export const formatDays = (start: string, end: string) => day.formatRange(new Date(start + 'T00:00:00+07:00'), new Date(end + 'T00:00:00+07:00'));
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'ดำเนินการไม่สำเร็จ';

export function elapsedTime(start: string, now: number): string {
  const timestamp = Date.parse(start);
  if (!Number.isFinite(timestamp) || !Number.isFinite(now)) return 'ไม่ทราบเวลา';
  if (timestamp > now) return 'ตรวจสอบเวลาในเครื่อง';
  const seconds = Math.floor((now - timestamp) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours ? `${hours} ชม. ${minutes} นาที ${remainder} วินาที`
    : minutes ? `${minutes} นาที ${remainder} วินาที` : `${remainder} วินาที`;
}

export function statusLabel(state: string) {
  return statuses[state] || state;
}
