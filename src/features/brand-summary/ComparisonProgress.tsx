import { useEffect, useState } from 'react';
import type { ComparisonJob } from '../../api';
import { elapsedTime } from '../../lib/presentation';
import { RockIllustration } from './RockIllustration';

export function ComparisonProgress({ job, stale }: { job: ComparisonJob; stale: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const queued = job.status === 'queued';

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [job.id]);

  return <section className="cmp-wait" aria-labelledby="comparison-progress-title">
    <div className="cmp-wait__art" aria-hidden="true">
      <span className="cmp-wait__sun" />
      <div className="cmp-wait__track">
        <div className="cmp-wait__rock">
          <RockIllustration />
        </div>
      </div>
      <span className="cmp-wait__ground" />
    </div>
    <div className="cmp-wait__content">
      <span className="tag tag--mustard">{queued ? 'IN THE QUEUE' : 'WORK IN PROGRESS'}</span>
      <h3 id="comparison-progress-title">{queued ? 'น้องหินกำลังรอคิว' : 'น้องหินกำลังช่วยวิเคราะห์'}</h3>
      <p role="status">{queued
        ? 'งานอยู่ในคิว รอ worker รับงาน ยังไม่เริ่มวิเคราะห์ หากรอนานให้ตรวจว่า worker รองรับงานสรุปและเชื่อมต่อระบบนี้'
        : 'worker รับงานแล้ว กำลังดำเนินการ ระบบยังระบุเวลาเสร็จไม่ได้'}</p>
      {stale && <p className="cmp-wait__stale">สถานะที่แสดงอาจไม่ล่าสุด ระบบกำลังลองตรวจใหม่</p>}
      <ol className="cmp-wait__steps" aria-label="สถานะงานสรุปรวม">
        <li data-state={queued ? 'current' : 'done'} aria-current={queued ? 'step' : undefined}>1 · รอคิว</li>
        <li data-state={queued ? 'upcoming' : 'current'} aria-current={queued ? undefined : 'step'}>2 · ประมวลผล</li>
        <li data-state="upcoming">3 · รายงานพร้อม</li>
      </ol>
      <p className="cmp-wait__time">เวลาตั้งแต่ส่งงาน <strong aria-live="off">{elapsedTime(job.created_at, now)}</strong></p>
      <p className="cmp-wait__note">ระบบตรวจสถานะอัตโนมัติ · ปิดหน้าแล้วกลับมาดูจากคลังได้ · ยังประเมินเวลาที่เหลือไม่ได้</p>
    </div>
  </section>;
}
