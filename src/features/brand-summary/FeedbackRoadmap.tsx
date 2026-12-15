import { CheckCircle2, ClipboardList, Link2, MessageSquareText, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const fields = [
  { icon: Link2, title: 'เชื่อมคลิปกับรายงาน', detail: 'กดปุ่มด้านล่าง วางลิงก์ TikTok และคัดลอกข้อแนะนำที่นำไปลอง' },
  { icon: ClipboardList, title: 'ติดตามผลจริง', detail: 'ระบบบันทึกยอดและ checkpoint 48 ชั่วโมงเมื่อ worker ทำงาน' },
  { icon: MessageSquareText, title: 'บันทึก feedback ทีม', detail: 'เพิ่มผลทดลอง ข้อสังเกต และขั้นตอนถัดไป รายงานใหม่ของแบรนด์จะอ่านผลนี้ด้วย' },
  { icon: Sparkles, title: 'เลือกข้อแนะนำเป็นรายการ', detail: 'ยังต้องคัดลอกข้อความเอง; การเลือกด้วย recommendation ID ยังไม่รองรับ' },
];

export function FeedbackRoadmap({ reportId }: { reportId?: string }) {
  return <aside aria-labelledby="feedback-roadmap-title" className="card card--riso sum-roadmap">
    <span className="tape" aria-hidden="true" />
    <div className="card__body">
      <div className="eyebrow">NEXT STEPS</div>
      <h3 id="feedback-roadmap-title" style={{ marginTop: 6 }}>นำข้อแนะนำไปติดตามผล</h3>
      <p className="sum-muted" style={{ marginTop: 10 }}>เชื่อมรายงานกับคลิปจริง แล้วกลับมาดูผลและบันทึกสิ่งที่ทีมเรียนรู้</p>
      <ol>
        {fields.map(({ icon: Icon, title, detail }, index) => <li key={title}>
          {index < 3 ? <CheckCircle2 aria-hidden="true" className="ico ico-ok" /> : <Icon aria-hidden="true" className="ico ico-wait" />}
          <div><strong>{title}</strong><span className="sum-muted">{detail}</span></div>
        </li>)}
      </ol>
      <p className="sum-muted mono" style={{ marginTop: 16, fontSize: '.8rem' }}>
        การเก็บข้อมูลอัตโนมัติต้องเปิด tracking worker แยกไว้ต่อเนื่อง; หากเครื่องหยุดจะไม่มี snapshot ย้อนหลัง
      </p>
      <Link to={reportId ? `/tracking?report=${reportId}` : '/tracking'} className="btn btn--primary">{reportId ? 'ลองทำตามรายงานนี้' : 'ไปหน้าติดตามคลิป'}</Link>
    </div>
  </aside>;
}
