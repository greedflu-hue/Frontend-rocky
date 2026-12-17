export type LiffClient = typeof import('@line/liff').default;
export type LineFlexMessage = Extract<Parameters<LiffClient['shareTargetPicker']>[0][number], { type: 'flex' }>;
type ShareClient = Pick<LiffClient, 'isLoggedIn' | 'isApiAvailable' | 'shareTargetPicker'>;

export type LineDeliveryStatus = 'pending' | 'accepted' | 'unknown' | 'failed';
export const lineDeliveryLabels: Record<LineDeliveryStatus, string> = {
  pending: 'กำลังรอผล', accepted: 'LINE รับคำขอแล้ว', unknown: 'ยังยืนยันผลไม่ได้', failed: 'LINE ไม่รับคำขอ',
};

export function lineShareToken(search: string): string {
  const params = new URLSearchParams(search);
  const state = params.get('liff.state');
  const token = params.get('token') ?? (state ? new URL(state, 'https://share.invalid').searchParams.get('token') : null);
  if (!token || token.length > 2048) throw new Error('ไม่พบลิงก์การ์ดที่ถูกต้อง กรุณาเปิดจากปุ่มส่งต่อบนการ์ด LINE');
  return token;
}

export async function forwardLineCard(client: ShareClient, message: LineFlexMessage): Promise<'sent' | 'cancelled'> {
  if (!client.isLoggedIn()) throw new Error('กรุณาเข้าสู่ระบบ LINE ก่อนเลือกผู้รับ');
  if (!client.isApiAvailable('shareTargetPicker')) throw new Error('อุปกรณ์นี้ยังเปิดตัวเลือกผู้รับไม่ได้ กรุณาเปิดลิงก์ใน LINE ที่อัปเดตแล้ว');
  const result = await client.shareTargetPicker([message], { isMultiple: true });
  return result?.status === 'success' ? 'sent' : 'cancelled';
}
