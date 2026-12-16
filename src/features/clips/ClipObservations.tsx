import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import type { Observation } from '../../api';
import { DataTable } from '../../components/DataTable';
import { panelStyles, textLinkStyles } from '../../components/uiStyles';
import { StatusBadge } from '../../components/StatusBadge';
import { amount } from '../../lib/clipMetrics';
import { errorMessage, formatDate } from '../../lib/presentation';


const tiktokFields = {
  title: 'ชื่อคลิป', creator: 'ครีเอเตอร์', description: 'คำบรรยาย', published: 'วันที่โพสต์',
  duration: 'ความยาว (วินาที)', views: 'ยอดวิว', likes: 'ไลก์', shares: 'แชร์', comment_count: 'ยอดคอมเมนต์',
};

const tiktokReasons: Record<string, string> = {
  title_missing: 'หาชื่อคลิปที่ตรงกันใน Kalodata ไม่พบ',
  detail_missing: 'เปิดหน้ารายละเอียดคลิปใน Kalodata ไม่สำเร็จ',
  button_missing: 'ไม่พบปุ่ม View on TikTok',
  destination_missing: 'ปุ่ม View on TikTok ไม่พาไปยังลิงก์วิดีโอ',
  navigation_failed: 'เปิดหน้าคลิปไม่สำเร็จ',
  login_required: 'TikTok ขอให้เข้าสู่ระบบก่อนดูคอมเมนต์',
  verification_required: 'TikTok ขอให้ยืนยันตัวตน',
  render_timeout: 'คอมเมนต์ไม่ปรากฏภายในเวลาที่กำหนด',
  network_error: 'เปิดหน้า TikTok หรืออ่านคอมเมนต์ไม่สำเร็จ',
};

export function ClipObservations({ observations, onRetryLink }: {
  observations: Observation[]; onRetryLink?: (item: Observation) => Promise<void>;
}) {
  const [busy, setBusy] = useState<number>();
  const [feedback, setFeedback] = useState<{ id: number; error?: string }>();

  async function retryLink(item: Observation) {
    if (!onRetryLink || busy !== undefined) return;
    setBusy(item.id);
    setFeedback(undefined);
    try {
      await onRetryLink(item);
      setFeedback({ id: item.id });
    } catch (failure) {
      setFeedback({ id: item.id, error: errorMessage(failure) });
    } finally {
      setBusy(undefined);
    }
  }
  const withCaptureDetails = observations.filter((item) => item.tiktok || item.requested_stages);
  return (
    <section className={panelStyles}>
      <h2 className="px-[16px] py-3.5 text-[1.15rem] font-semibold">สถิติตามรอบ</h2>
      <DataTable headings={['วันที่ดึง', 'แบรนด์', 'ยอดวิว', 'ยอดขาย (ชิ้น)', 'รายได้ (บาท)']}>
        {observations.map((item) => (
          <tr key={item.id}>
            <td>{formatDate(item.taken_at)}</td>
            <td>{item.brand}</td>
            <td>{amount(item.views, 'วิว')}</td>
            <td>{amount(item.sales, 'ชิ้น')}</td>
            <td>{amount(item.revenue)}</td>
          </tr>
        ))}
      </DataTable>

      {withCaptureDetails.length > 0 &&
        <div className="divide-y divide-line border-t border-line">
          {withCaptureDetails.map((item) => (
            <details key={item.id} className="px-[16px] py-3.5">
              <summary className="cursor-pointer text-sm font-semibold">ผลการดึง · {formatDate(item.taken_at)} · {item.brand}</summary>
              <div className="mt-3 grid gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">ไฟล์ MP4 <StatusBadge state={item.video_state} /> Gemini <StatusBadge state={item.report_state} /></div>
                {item.tiktok ? <>
                  <div className="flex flex-wrap items-center gap-2">
                    ลิงก์ TikTok {item.tiktok.url ? <a className={textLinkStyles} href={item.tiktok.url} target="_blank" rel="noreferrer">เปิดบน TikTok</a> : <StatusBadge state={item.tiktok.link_status === 'unavailable' ? 'unavailable_data' : item.tiktok.link_status} />}
                  </div>
                  {(item.tiktok.metadata_status || item.tiktok.comments_status) && <div className="flex flex-wrap items-center gap-2">
                    {item.tiktok.metadata_status && <>ข้อมูล TikTok <StatusBadge state={item.tiktok.metadata_status === 'unavailable' ? 'unavailable_data' : item.tiktok.metadata_status} /></>}
                    {item.tiktok.comments_status && <>คอมเมนต์ <StatusBadge state={item.tiktok.comments_status === 'unavailable' ? 'unavailable_data' : item.tiktok.comments_status} /> {item.tiktok.sample_count} รายการ</>}
                  </div>}
                  {item.tiktok.reply_count !== undefined && <p>เก็บคำตอบได้ {item.tiktok.reply_count} รายการ</p>}
                  {[item.tiktok.link_reason, item.tiktok.comments_reason].map((reason) => reason && tiktokReasons[reason] &&
                    <p key={reason} className="text-muted">{tiktokReasons[reason]}</p>)}
                  {item.tiktok.metadata && <dl className="grid gap-2 min-[760px]:grid-cols-2">
                    {Object.entries(tiktokFields).map(([field, label]) => <div className="min-w-0 wrap-anywhere" key={field}>
                      <dt className="text-muted">{label}</dt><dd>{item.tiktok?.metadata?.[field] ?? '—'}</dd>
                    </div>)}
                  </dl>}
                  {!!item.tiktok.comments?.length && <ol className="grid list-decimal gap-1 ps-5">
                    {item.tiktok.comments.map((comment, index) => <li className="wrap-anywhere" key={index}>
                      {comment.text}{comment.likes !== null && <span className="ms-2 text-muted">{comment.likes} ไลก์</span>}
                      {!!comment.replies?.length && <ul aria-label="คำตอบใต้คอมเมนต์" className="my-2 grid gap-1.5 border-s-2 border-line ps-3">
                        {comment.replies.map((reply, replyIndex) => <li key={replyIndex}>
                          {reply.text}{reply.likes !== null && <span className="ms-2 text-muted">{reply.likes} ไลก์</span>}
                        </li>)}
                      </ul>}
                    </li>)}
                  </ol>}
                </> : <div className="flex flex-wrap items-center gap-2">
                  ลิงก์ TikTok <StatusBadge state={item.requested_stages?.some((stage) => stage.startsWith('tiktok_')) ? 'unavailable_data' : 'skipped'} />
                </div>}
                {onRetryLink && item.can_retry_tiktok_link && <div>
                  <Button disabled={busy !== undefined || item.tiktok_link_retry_active} onClick={() => void retryLink(item)}>
                    {busy === item.id ? 'กำลังส่งคำขอ' : item.tiktok_link_retry_active ? 'กำลังตรวจลิงก์' : 'ลองเก็บลิงก์ใหม่'}
                  </Button>
                </div>}
                {feedback?.id === item.id && (feedback.error
                  ? <Alert className="mt-1">{feedback.error}</Alert>
                  : <p role="status" className="text-muted">{item.tiktok_link_retry_active ? 'ส่งเข้าคิวแล้ว'
                    : item.tiktok?.url ? 'บันทึกลิงก์แล้ว' : 'ยังยืนยันลิงก์ของคลิปนี้ไม่ได้'}</p>)}
              </div>
            </details>
          ))}
        </div>}
    </section>
  );
}
