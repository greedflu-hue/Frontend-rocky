import { CircleHelp } from 'lucide-react';

export function TrackingStatus({ online, unavailable, loading }: { online: boolean; unavailable: boolean; loading: boolean }) {
  const status = unavailable ? 'ตรวจสอบสถานะเครื่องติดตามไม่ได้' : loading ? 'กำลังโหลดสถานะการติดตาม'
    : online ? 'เครื่องติดตามออนไลน์' : 'เครื่องติดตามออฟไลน์';
  return <section className="track-status" data-state={unavailable ? 'unavailable' : loading ? 'loading' : online ? 'online' : 'offline'}
    aria-label="สถานะการติดตาม">
    <div className="track-status__row">
      <div className="flex items-start gap-3">
        <span className="track-status__dot" aria-hidden="true" />
        <div>
          <p className="track-status__title">{status}</p>
          <p className="track-status__description">
            {loading ? 'กำลังตรวจสอบการทำงาน' : online ? 'เก็บยอดให้ทุก 30 นาที' : unavailable ? 'ลองโหลดหน้านี้ใหม่'
              : 'ยอดจะยังไม่เพิ่ม แจ้งผู้ดูแลระบบให้เปิดเครื่องติดตาม'}
          </p>
        </div>
      </div>
      <details className="track-status__help">
        <summary>
          <CircleHelp aria-hidden="true" className="h-4 w-4" /> วิธีเก็บข้อมูล
        </summary>
        <div className="mt-3 max-w-2xl space-y-2 leading-6">
          <p>เก็บครั้งแรกหลังเพิ่มลิงก์ แล้วเก็บซ้ำทุก 30 นาที และเก็บอีกครั้งเมื่อคลิปครบ 48 ชั่วโมง ถ้าทราบเวลาโพสต์</p>
          <p>ช่วงที่เครื่องติดตามปิดอยู่จะไม่มียอด และเก็บย้อนหลังไม่ได้</p>
          <p>ใช้ตัวเลขที่ TikTok แสดงต่อสาธารณะ ไม่ใช่ TikTok API ทางการ และไม่ยืนยันเจ้าของช่อง</p>
        </div>
      </details>
    </div>
  </section>;
}
