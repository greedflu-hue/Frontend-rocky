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
            {loading ? 'กำลังตรวจสอบการทำงานของ worker' : `เก็บข้อมูลทุก 30 นาทีตามเวลาไทย · ${online ? 'แสดงเวลาที่เก็บจริงในแต่ละคลิป' : 'การเปิดหน้าเว็บหรือ API อย่างเดียวไม่เริ่มเก็บข้อมูล'}`}
          </p>
        </div>
      </div>
      <details className="track-status__help">
        <summary>
          <CircleHelp aria-hidden="true" className="h-4 w-4" /> วิธีเก็บข้อมูล
        </summary>
        <div className="mt-3 max-w-2xl space-y-2 leading-6">
          <p>เก็บครั้งแรกหลังเพิ่มลิงก์ และเมื่อครบ 48 ชั่วโมงหากทราบเวลาโพสต์ หากเครื่องหยุดหรือดึงไม่สำเร็จจะแสดงเวลาที่เก็บจริง โดยไม่สร้างข้อมูลย้อนหลัง</p>
          <p>ใช้ yt-dlp ไม่ใช่ TikTok API ทางการ และไม่ยืนยันเจ้าของช่อง</p>
          {!online && !loading && !unavailable && <div>
            <p>ถ้าติดตั้งตัวเฝ้าดู Windows แล้ว ให้รอประมาณ 15 วินาทีและตรวจ log ก่อนเปิด worker เอง เพื่อป้องกัน process ซ้ำ</p>
            <p className="mt-2 font-semibold text-ink">ติดตั้งหรือเริ่มตัวเฝ้าดู:</p>
            <code className="mt-1 block overflow-x-auto rounded-lg bg-rail px-3 py-2 text-xs text-rail-ink">.\scripts\install_tracking_worker_supervisor.ps1</code>
            <p className="mt-2 font-semibold text-ink">หากไม่ใช้ตัวเฝ้าดู จึงเปิด worker ใน Terminal แยกจาก API:</p>
            <code className="mt-1 block overflow-x-auto rounded-lg bg-rail px-3 py-2 text-xs text-rail-ink">uv run --project backend --locked python backend/manage.py track_posts</code>
            <p className="mt-1 text-xs">เครื่องที่ sleep, ปิด หรือออกจากระบบจะหยุดเก็บ และไม่มี snapshot ย้อนหลัง</p>
          </div>}
        </div>
      </details>
    </div>
  </section>;
}
