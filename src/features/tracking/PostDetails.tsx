import { ChartNoAxesCombined, ExternalLink, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { amount } from '../../lib/clipMetrics';
import { ClipMeta } from '../clips/ClipMeta';
import { formatDate } from '../../lib/presentation';
import { GrowthChart, MetricPicker } from './GrowthChart';
import { PostThumbnail } from './PostThumbnail';
import { ageText, changeText, creatorName, feedbackDue, isCompetitorClip, isPublicInstagram, metrics, platformName, postStatus, postTitle, sourceText, trackingDone, valueText } from './tracking';
import { ClipMoneyForm } from './ClipMoneyForm';
import { LinkReport } from './LinkReport';
import { SnapshotHistory } from './SnapshotHistory';
import { TeamFeedback } from './TeamFeedback';
import { WatchTime } from './WatchTime';
import type { Metric, TrackedPost } from './tracking';

function VideoPreview({ item }: { item: TrackedPost }) {
  return <div>
    <div className="relative mx-auto flex min-h-[140px] max-h-[440px] max-w-[248px] items-center justify-center overflow-hidden rounded-xl bg-sky-panel">
      <PostThumbnail src={item.thumbnail_url} alt={`ภาพตัวอย่าง: ${postTitle(item)}`}
        className="max-h-[440px] max-w-full object-contain"
        fallbackClassName="min-h-[140px] w-full" />
    </div>
    <p className="mt-3 text-xs leading-5 text-muted">ภาพนิ่งจาก {platformName(item)} เปิดใน {platformName(item)} เพื่อดูโพสต์เต็ม</p>
    <a href={item.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
      ดูบน {platformName(item)} <ExternalLink aria-hidden="true" className="h-4 w-4" />
    </a>
  </div>;
}
export function PostDetails({ item, compact, campaigns, operator, busy, loadError, metric, setMetric, color, onFeedbackSaved, onActive, onDelete, onCompare }: {
  item: TrackedPost; compact: boolean; campaigns: string[]; operator: boolean; busy: boolean; loadError: string;
  metric: Metric; setMetric: (metric: Metric) => void; color: string;
  onFeedbackSaved: () => void;
  onActive: (item: TrackedPost) => void; onDelete: (item: TrackedPost) => void;
  onCompare?: () => void;
}) {
  const last = item.snapshots.at(-1), previous = item.snapshots.at(-2);
  const current = last?.[metric];
  const before = previous?.[metric];
  const delta = current != null && before != null ? current - before : null;
  const hours = last && previous ? (Date.parse(last.checked_at) - Date.parse(previous.checked_at)) / 3600000 : 0;
  const rate = delta != null && hours > 0 ? delta / hours : null;
  const label = metrics.find((m) => m.key === metric)?.label ?? '';
  const postColors = new Map([[item.id, color]]);
  const checkpointSnapshot = item.checkpoint.snapshot;
  const windows = [{ label: '6 ชั่วโมง', hours: 6 }, { label: '24 ชั่วโมง', hours: 24 }, { label: '7 วัน', hours: 168 }];
  return <div>
    <div className="p-5 sm:p-6">
      <div className="mt-2 flex items-start gap-4">
        {compact && <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-sky-panel">
          <PostThumbnail src={item.thumbnail_url} alt={`ภาพตัวอย่าง: ${postTitle(item)}`}
            className="h-full w-full object-contain" />
        </div>}
        <div className="min-w-0">
          <h2 id={compact ? 'preview-title' : 'detail-heading'} className="break-words text-xl font-semibold">{postTitle(item)}</h2>
          <p className="mt-1 text-xs text-muted">{[sourceText(item), platformName(item), creatorName(item), item.kol_name].filter(Boolean).join(' · ')}</p>
          <ClipMeta clip={item} />
        </div>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted"><strong className="font-semibold text-ink">{postStatus(item)}</strong> {last ? `เก็บล่าสุด ${formatDate(last.checked_at)}` : 'ยังไม่มีผลที่เก็บได้'}{item.active && item.next_check_at && ` รอบถัดไป ${formatDate(item.next_check_at)}`}</p>
      {item.active && item.status === 'failed' && item.message && <p className="mt-1 text-sm leading-6">{item.message}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant={feedbackDue(item) ? 'primary' : 'subtle'} onClick={() => {
          const title = document.getElementById(`feedback-title-${item.id}`);
          title?.focus({ preventScroll: true });
          title?.scrollIntoView({ block: 'start' });
        }}>บันทึก feedback</Button>
        <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[39px] items-center gap-2 rounded-[7px] border border-line bg-paper px-3 text-sm font-semibold text-link hover:underline">เปิดบน {platformName(item)} <ExternalLink aria-hidden="true" className="h-4 w-4" /></a>
        {onCompare && <Button onClick={onCompare}><ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" /> เปรียบเทียบคลิป</Button>}
        {operator && <>{!trackingDone(item) && <Button disabled={busy || Boolean(loadError)} onClick={() => onActive(item)}>{item.active ? 'หยุดติดตาม' : 'ติดตามต่อ'}</Button>}
          {item.deletable !== false && <Button className="track-delete" disabled={busy || Boolean(loadError)} onClick={() => onDelete(item)}><Trash2 aria-hidden="true" className="h-4 w-4" /> ลบคลิป</Button>}</>}
      </div>
      {operator && item.deletable === false && <p className="mt-2 text-xs leading-5 text-muted">โพสต์ใหม่ของเพจเราจะลบได้หลังโพสต์ครบ 48 ชั่วโมง เพราะถ้าลบก่อน ระบบจะเจอแล้วเพิ่มกลับมาเอง</p>}
      {item.source_report && <section className="mt-4 rounded-xl border border-blue-line bg-sky-panel p-4" aria-label="ข้อแนะนำต้นทาง">
        <p className="text-xs font-semibold text-link">รายงานอ้างอิง · {item.source_report.brand_name} · {formatDate(item.source_report.created_at)}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm"><strong>ข้อแนะนำที่เลือก:</strong> {item.recommendation}</p>
        {item.adaptation && <p className="mt-2 whitespace-pre-wrap text-sm"><strong>สิ่งที่ทีมปรับ:</strong> {item.adaptation}</p>}
      </section>}
      {operator && <LinkReport key={item.id} item={item} onSaved={onFeedbackSaved} />}
      {item.competitor_baseline && <section className="mt-4 rounded-xl border border-blue-line bg-sky-panel p-4" aria-label="คลิปคู่แข่งที่ใช้เทียบ">
        <p className="text-xs font-semibold text-link">คลิปคู่แข่งที่ใช้เทียบ · {item.competitor_baseline.brand} · เก็บ {formatDate(item.competitor_baseline.taken_at)}</p>
        <h3 className="mt-1 font-semibold">{item.competitor_baseline.title || `คลิป ${item.competitor_baseline.video_id}`}</h3>
        <ClipMeta clip={item.competitor_baseline} />
        <p className="mt-1 text-xs leading-5 text-muted">ยอดคู่แข่งเป็นยอดตอนที่เลือก ไม่อัปเดตตาม</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><dt className="text-xs text-muted">วิวคู่แข่งตอนเลือก</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.views, 'วิว')}</dd></div>
          <div><dt className="text-xs text-muted">วิวคลิปนี้ล่าสุด</dt><dd className="mt-1 font-semibold">{last?.views == null ? '—' : `${valueText(last.views)} วิว`}</dd></div>
          <div><dt className="text-xs text-muted">ยอดขายคู่แข่ง</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.sales, 'ชิ้น')}</dd></div>
          <div><dt className="text-xs text-muted">รายได้คู่แข่ง</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.revenue)}</dd></div>
        </dl>
      </section>}
    </div>
    <div className={`grid border-t border-line ${compact ? '' : 'xl:grid-cols-[minmax(0,1fr)_300px]'}`}>
      <div className="min-w-0 p-5 sm:p-6">
        <h3 className="text-lg font-semibold">การเติบโตของ{label}</h3>
        <p className="mt-1 text-sm leading-6 text-muted">ชี้หรือแตะที่เส้นเพื่อดูยอดแต่ละรอบ</p>
        <div className="mt-3"><MetricPicker metric={metric} onChange={setMetric} name={compact ? 'preview-metric' : 'detail-metric'} /></div>
        <div className="mt-4"><GrowthChart posts={[item]} metric={metric} alignment="date" postColors={postColors} /></div>
        <p className="mt-2 text-xs leading-5 text-muted">แสดง 500 ครั้งล่าสุด ช่วงที่เส้นขาดคือเก็บยอดไม่ได้ ไม่ใช่ศูนย์ ตัวเลขจาก {platformName(item)} อาจ{item.platform === 'tiktok' && 'ถูกปัดเศษหรือ'}อัปเดตช้า{item.platform === 'youtube' && ' และ YouTube ไม่บอกยอดแชร์'}
          {isPublicInstagram(item) && ' โพสต์นี้เป็นของบัญชีอื่น Instagram จึงให้แค่ไลก์กับจำนวนคอมเมนต์ และยอดวิวเฉพาะ Reels'}</p>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((m) => <div key={m.key} className="rounded-xl border border-line bg-canvas p-4"><p className="text-xs font-semibold text-muted">{m.label}</p><p className="mt-2 text-xl font-semibold">{valueText(last?.[m.key])}</p></div>)}
        </div>
        <section className="mt-6 rounded-xl border border-line p-4" aria-label="ยอดตอนครบ 48 ชั่วโมงที่ติดตาม">
          <h3 className="font-semibold">ยอดตอนครบ 48 ชั่วโมงที่ติดตาม</h3>
          {!item.checkpoint.target_at ? <p className="mt-1 text-sm text-muted">ยังไม่ทราบเวลาโพสต์ จึงยังไม่รู้ว่าครบ 48 ชั่วโมงเมื่อไร</p> : <>
            <p className="mt-1 text-sm">{item.checkpoint.status === 'captured' ? 'เก็บได้ตามกำหนด'
              : item.checkpoint.status === 'late' ? 'เก็บได้ล่าช้า'
                : item.checkpoint.status === 'missed' ? 'เก็บยอดตอนครบ 48 ชั่วโมงไม่ทัน'
                  : item.checkpoint.status === 'overdue' ? 'ครบ 48 ชั่วโมงแล้ว ยังเก็บยอดไม่ได้'
                    : 'ยังไม่ครบ 48 ชั่วโมง'}</p>
            <p className="mt-1 text-xs leading-5 text-muted">กำหนด {formatDate(item.checkpoint.target_at)}
              {item.checkpoint.checked_at && ` · เก็บจริง ${formatDate(item.checkpoint.checked_at)}`}
              {item.published_at && ` · ${ageText(item.published_at, item.checkpoint.checked_at ?? item.checkpoint.target_at)}`}</p>
            {checkpointSnapshot ? <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {metrics.map((metricItem) => <div key={metricItem.key} className="rounded-lg bg-sky-panel p-3">
                <dt className="text-xs text-muted">{metricItem.label}</dt>
                <dd className="mt-1 font-semibold">{valueText(checkpointSnapshot[metricItem.key])}</dd>
              </div>)}
            </dl> : item.checkpoint.checked_at
              ? <p className="mt-2 text-xs text-muted">ไม่พบยอดที่เก็บไว้ตอนนั้น</p> : null}
          </>}
        </section>
        <section className="mt-7" aria-label="ผลต่างตามช่วงเวลา">
          <h3 className="font-semibold">การเปลี่ยนแปลงของ{label}</h3>
          <p className="mt-1 text-xs leading-5 text-muted">เทียบยอดล่าสุดกับยอดที่เก็บได้ก่อนหน้านั้น</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {windows.map((window) => {
              const target = last ? Date.parse(last.checked_at) - window.hours * 3600000 : NaN;
              const baseline = [...item.snapshots].reverse().find((snapshot) => Date.parse(snapshot.checked_at) <= target);
              const value = baseline?.[metric];
              const difference = current != null && value != null ? current - value : null;
              return <div key={window.hours} className="rounded-xl border border-line p-4">
                <p className="text-xs font-semibold text-muted">{window.label}ที่ผ่านมา</p>
                <p className="mt-2 text-xl font-semibold">{changeText(difference)}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{difference == null || !baseline ? 'ยังมีข้อมูลไม่เพียงพอ' : `จาก ${formatDate(baseline.checked_at)}`}</p>
              </div>;
            })}
            <div className="rounded-xl border border-line p-4"><p className="text-xs font-semibold text-muted">ความเร็วรอบล่าสุด</p>
              <p className="mt-2 text-xl font-semibold">{rate == null ? '—' : `${changeText(Math.round(rate))} / ชม.`}</p>
              <p className="mt-1 text-xs leading-5 text-muted">คำนวณจากเวลาเก็บจริงสองครั้งล่าสุด</p></div>
          </div>
        </section>
        <TeamFeedback key={`feedback-${item.id}`} item={item} onSaved={onFeedbackSaved} />
        {!isCompetitorClip(item) && <WatchTime key={`watch-${item.id}`} item={item} onSaved={onFeedbackSaved} />}
        {item.money && !isCompetitorClip(item) && <ClipMoneyForm key={`money-${item.id}`} item={item} money={item.money}
          campaigns={campaigns} onSaved={onFeedbackSaved} />}
        <SnapshotHistory key={`history-${item.id}`} item={item} />
      </div>
      {!compact && <aside className="min-w-0 border-t border-line p-5 xl:border-t-0 xl:border-l" aria-label="ดูคลิป">
        <h3 className="font-semibold">ดูคลิปที่ติดตาม</h3><div className="mt-3"><VideoPreview key={item.id} item={item} /></div>
        <div className="mt-6 border-t border-line pt-4 text-sm"><h3 className="font-semibold">เกี่ยวกับคลิปนี้</h3>
          <p className="mt-2 text-muted">โพสต์เมื่อ: {item.published_at ? formatDate(item.published_at) : 'ไม่ทราบเวลา'}</p></div>
      </aside>}
    </div>
  </div>;
}
