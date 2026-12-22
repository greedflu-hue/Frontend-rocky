export type Provider = 'google' | 'facebook' | 'tiktok';
export const providerNames: Record<Provider, string> = { google: 'Google', facebook: 'Facebook', tiktok: 'TikTok' };
export type SocialState = { providers: Provider[]; linked: Provider[] };

/** What /api/auth/social/callback/ reports back in ?social= */
const results: Record<string, { ok: boolean; text: string }> = {
  requested: { ok: true, text: 'ส่งคำขอเข้าร่วมแล้ว รอผู้ดูแลอนุมัติ แล้วกลับมาเข้าด้วยปุ่มเดิมได้เลย' },
  waiting: { ok: false, text: 'บัญชีนี้ยังเข้าใช้งานไม่ได้ ถ้ารอนานแล้วให้ติดต่อผู้ดูแล' },
  unknown: { ok: false, text: 'บัญชีนี้ยังไม่ได้เชื่อมกับสมาชิก เข้าด้วยชื่อผู้ใช้ก่อน แล้วเชื่อมจากเมนูบัญชีมุมขวาบน' },
  cancelled: { ok: false, text: 'ยกเลิกแล้ว ยังไม่ได้เชื่อมหรือเข้าสู่ระบบ' },
  failed: { ok: false, text: 'เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง' },
  linked: { ok: true, text: 'เชื่อมบัญชีแล้ว ครั้งหน้าใช้ปุ่มนี้เข้าสู่ระบบได้เลย' },
  taken: { ok: false, text: 'บัญชีนี้เชื่อมกับสมาชิกคนอื่นอยู่แล้ว' },
  other: { ok: false, text: 'คุณเชื่อมบัญชีอื่นของบริการนี้ไว้แล้ว ยกเลิกอันเดิมก่อน' },
};
export function socialResult(search: string) {
  const code = new URLSearchParams(search).get('social');
  return code ? Object.hasOwn(results, code) ? results[code] : results.failed : null;
}
/** Reads the result once and takes it out of the address, so a reload does not repeat it. */
export function takeSocialResult() {
  const result = socialResult(window.location.search);
  if (result) window.history.replaceState(window.history.state, '', window.location.pathname);
  return result;
}
