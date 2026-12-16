import { ChartNoAxesCombined, ExternalLink, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { amount } from '../../lib/clipMetrics';
import { ClipMeta } from '../clips/ClipMeta';
import { formatDate } from '../../lib/presentation';
import { GrowthChart, MetricPicker } from './GrowthChart';
import { TikTokThumbnail } from './TikTokThumbnail';
import { changeText, isCompetitorClip, metrics, postStatus, postTitle, valueText } from './tracking';
import { LinkReport } from './LinkReport';
import { TeamFeedback } from './TeamFeedback';
import { WatchTime } from './WatchTime';
import type { Metric, TrackedPost } from './tracking';

function VideoPreview({ item }: { item: TrackedPost }) {
  return <div>
    <div className="relative mx-auto flex min-h-[140px] max-h-[440px] max-w-[248px] items-center justify-center overflow-hidden rounded-xl bg-sky-panel">
      <TikTokThumbnail src={item.thumbnail_url} alt={`ภาพตัวอย่างจาก TikTok: ${postTitle(item)}`}
        className="max-h-[440px] max-w-full object-contain"
        fallbackClassName="min-h-[140px] w-full" />
    </div>
    <p className="mt-3 text-xs leading-5 text-muted">ภาพตัวอย่างมาจาก metadata ของโพสต์; กดเปิด TikTok เพื่อเล่นคลิป</p>
    <a href={item.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
      เล่นบน TikTok <ExternalLink aria-hidden="true" className="h-4 w-4" />
    </a>
  </div>;
}
export function PostDetails({ item, compact, operator, busy, loadError, metric, setMetric, color, onFeedbackSaved, onActive, onDelete, onCompare }: {
  item: TrackedPost; compact: boolean; operator: boolean; busy: boolean; loadError: string;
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
  const checkpointCheckedAt = item.checkpoint.checked_at;
  const checkpointSnapshot = checkpointCheckedAt
    ? item.snapshots.find((snapshot) => Date.parse(snapshot.checked_at) === Date.parse(checkpointCheckedAt))
    : undefined;
  const windows = [{ label: '6 ชั่วโมง', hours: 6 }, { label: '24 ชั่วโมง', hours: 24 }, { label: '7 วัน', hours: 168 }];
  return <div>
    <div className="p-5 sm:p-6">
      <p className="text-xs font-semibold tracking-wide text-link">TRACKED VIDEO</p>
      <div className="mt-2 flex items-start gap-4">
        {compact && <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-sky-panel">
          <TikTokThumbnail src={item.thumbnail_url} alt={`ภาพตัวอย่างจาก TikTok: ${postTitle(item)}`}
            className="h-full w-full object-contain" />
        </div>}
        <div className="min-w-0">
          <h2 id={compact ? 'preview-title' : 'detail-heading'} className="break-words text-xl font-semibold">{postTitle(item)}</h2>
          <p className="mt-1 text-xs text-muted">{item.url.match(/tiktok\.com\/(@[^/]+)/i)?.[1] ?? `TikTok · ${item.video_id}`}</p>
          <ClipMeta clip={item} />
          {item.kol_name && <p className="mt-1 text-xs font-semibold text-link">KOL/ช่อง · {item.kol_name}</p>}
        </div>
      </div>
      <p className="mt-2 text-sm font-semibold">{postStatus(item)}</p>
      <p className="mt-1 text-xs leading-5 text-muted">{last ? `เก็บล่าสุด ${formatDate(last.checked_at)}` : 'ยังไม่มีผลที่เก็บได้'}{item.active && ` · รอบถัดไป ${formatDate(item.next_check_at)}`}</p>
      {item.source_report && <section className="mt-4 rounded-xl border border-blue-line bg-sky-panel p-4" aria-label="ข้อแนะนำต้นทาง">
        <p className="text-xs font-semibold text-link">รายงานอ้างอิง · {item.source_report.brand_name} · {formatDate(item.source_report.created_at)}</p>
        <p className="mt-2 whitespace-pre-wrap text-sm"><strong>ข้อแนะนำที่เลือก:</strong> {item.recommendation}</p>
        {item.adaptation && <p className="mt-2 whitespace-pre-wrap text-sm"><strong>สิ่งที่ทีมปรับ:</strong> {item.adaptation}</p>}
      </section>}
      {operator && <LinkReport key={item.id} item={item} onSaved={onFeedbackSaved} />}
      {item.competitor_baseline && <section className="mt-4 rounded-xl border border-blue-line bg-sky-panel p-4" aria-label="baseline คลิปคู่แข่ง">
        <p className="text-xs font-semibold text-link">BASELINE คู่แข่ง · {item.competitor_baseline.brand} · เก็บ {formatDate(item.competitor_baseline.taken_at)}</p>
        <h3 className="mt-1 font-semibold">{item.competitor_baseline.title || `คลิป ${item.competitor_baseline.video_id}`}</h3>
        <ClipMeta clip={item.competitor_baseline} />
        <p className="mt-1 text-xs leading-5 text-muted">ยอดคู่แข่งเป็น snapshot ตอนเลือก ไม่อัปเดตอัตโนมัติ; เวลาวัดของแต่ละคลิปอาจต่างกัน</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><dt className="text-xs text-muted">วิวคู่แข่งตอนเลือก</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.views, 'วิว')}</dd></div>
          <div><dt className="text-xs text-muted">วิวโพสต์นี้ล่าสุด</dt><dd className="mt-1 font-semibold">{valueText(last?.views)}</dd></div>
          <div><dt className="text-xs text-muted">ยอดขายคู่แข่ง</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.sales, 'ชิ้น')}</dd></div>
          <div><dt className="text-xs text-muted">รายได้คู่แข่ง</dt><dd className="mt-1 font-semibold">{amount(item.competitor_baseline.revenue)}</dd></div>
        </dl>
      </section>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => document.getElementById(`feedback-title-${item.id}`)?.scrollIntoView({ block: 'start' })}>บันทึก feedback</Button>
        {onCompare && <Button onClick={onCompare}><ChartNoAxesCombined aria-hidden="true" className="h-4 w-4" /> เปรียบเทียบคลิป</Button>}
        <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[39px] items-center gap-2 rounded-[7px] border border-line bg-paper px-3 text-sm font-semibold text-link hover:underline">เปิดบน TikTok <ExternalLink aria-hidden="true" className="h-4 w-4" /></a>
        {operator && <><Button disabled={busy || Boolean(loadError)} onClick={() => onActive(item)}>{item.active ? 'หยุดติดตาม' : 'ติดตามต่อ'}</Button>
          <Button variant="danger" disabled={busy || Boolean(loadError)} onClick={() => onDelete(item)}><Trash2 aria-hidden="true" className="h-4 w-4" /> ลบคลิป</Button></>}
      </div>
    </div>
    <div className={`grid border-t border-line ${compact ? '' : 'xl:grid-cols-[minmax(0,1fr)_300px]'}`}>
      <div className="min-w-0 p-5 sm:p-6">
        <h3 className="text-lg font-semibold">การเติบโตของ{label}</h3>
        <p className="mt-1 text-sm leading-6 text-muted">ตัวเลขแต่ละจุดบันทึกตามเวลาที่เก็บได้จริง ไม่เติมข้อมูลย้อนหลัง</p>
        <div className="mt-3"><MetricPicker metric={metric} onChange={setMetric} name={compact ? 'preview-metric' : 'detail-metric'} /></div>
        <div className="mt-4"><GrowthChart posts={[item]} metric={metric} alignment="date" postColors={postColors} /></div>
        <p className="mt-2 text-xs leading-5 text-muted">ข้อมูลที่ขาดไม่ใช่ศูนย์ · แสดงประวัติล่าสุดไม่เกิน 500 ครั้ง · ตัวเลขจาก TikTok อาจถูกปัดเศษหรืออัปเดตไม่พร้อมกัน ผลต่าง 0 หมายถึงค่าที่ได้รับเท่าเดิม ไม่ได้ยืนยันว่ายอดจริงไม่เพิ่ม</p>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((m) => <div key={m.key} className="rounded-xl border border-line bg-canvas p-4"><p className="text-xs font-semibold text-muted">{m.label}</p><p className="mt-2 text-xl font-semibold">{valueText(last?.[m.key])}</p></div>)}
        </div>
        {!isCompetitorClip(item) && <WatchTime key={item.id} item={item} onSaved={onFeedbackSaved} />}
        <section className="mt-6 rounded-xl border border-line p-4" aria-label="checkpoint 48 ชั่วโมง">
          <h3 className="font-semibold">Checkpoint 48 ชั่วโมง</h3>
          {!item.checkpoint.target_at ? <p className="mt-1 text-sm text-muted">ยังไม่ทราบเวลาเผยแพร่ จึงยังตั้งเวลา checkpoint ไม่ได้</p> : <>
            <p className="mt-1 text-sm">{item.checkpoint.status === 'captured' ? 'เก็บได้ตามกำหนด'
              : item.checkpoint.status === 'late' ? 'เก็บได้ล่าช้า'
                : item.checkpoint.status === 'missed' ? 'พลาด checkpoint · ไม่มี snapshot ที่ใช้ได้'
                  : item.checkpoint.status === 'overdue' ? 'เลยกำหนดแล้ว ยังไม่มีผล checkpoint'
                    : 'รอถึงเวลา checkpoint'}</p>
            <p className="mt-1 text-xs leading-5 text-muted">กำหนด {formatDate(item.checkpoint.target_at)}
              {item.checkpoint.checked_at && ` · เก็บจริง ${formatDate(item.checkpoint.checked_at)}`}</p>
            {checkpointSnapshot ? <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {metrics.map((metricItem) => <div key={metricItem.key} className="rounded-lg bg-sky-panel p-3">
                <dt className="text-xs text-muted">{metricItem.label} ณ checkpoint</dt>
                <dd className="mt-1 font-semibold">{valueText(checkpointSnapshot[metricItem.key])}</dd>
              </div>)}
            </dl> : item.checkpoint.checked_at
              ? <p className="mt-2 text-xs text-muted">ไม่มี snapshot ของ checkpoint ในประวัติที่โหลด</p> : null}
          </>}
        </section>
        <section className="mt-7" aria-label="ผลต่างตามช่วงเวลา">
          <h3 className="font-semibold">การเปลี่ยนแปลงของ{label}</h3>
          <p className="mt-1 text-xs leading-5 text-muted">เทียบยอดล่าสุดกับจุดที่เก็บก่อนถึงช่วงเวลา ระยะจริงอาจยาวกว่า ไม่ประมาณยอดที่ไม่มี</p>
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
        <section className="mt-7" aria-label="คอมเมนต์">
          <h3 className="font-semibold">ความคิดเห็นของผู้ชม</h3>
          <p className="mt-1 text-sm leading-6 text-muted">จำนวนล่าสุดที่เก็บได้: {valueText(last?.comments)} · ระบบยังไม่ดึงข้อความคอมเมนต์หรือสรุปความคิดเห็น</p>
          <a href={item.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
            เปิดคลิปบน TikTok เพื่อดูความคิดเห็น <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        </section>
        <section className="mt-7" aria-label="ประวัติบันทึกตัวเลข">
          <h3 className="font-semibold">ประวัติบันทึกตัวเลข</h3>
          <p className="mt-1 text-sm text-muted">{label} เปลี่ยนจากรอบก่อน: {changeText(delta)}</p>
          {item.snapshots.length === 0 ? <p className="mt-4 text-sm text-muted">ยังไม่มีผลที่เก็บได้</p> :
            <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">ประวัติผลที่เก็บจริงสำหรับ {postTitle(item)}</caption>
              <thead className="bg-canvas text-xs text-muted"><tr><th scope="col" className="p-3">เวลาเก็บจริง</th>{metrics.map((m) => <th scope="col" key={m.key} className="p-3">{m.label}</th>)}</tr></thead>
              <tbody>{[...item.snapshots].reverse().map((snapshot, i) => <tr key={`${snapshot.checked_at}-${i}`} className="border-t border-line"><td className="p-3">{formatDate(snapshot.checked_at)}</td>{metrics.map((m) => <td key={m.key} className="p-3">{valueText(snapshot[m.key])}</td>)}</tr>)}</tbody>
            </table></div>}
        </section>
        <TeamFeedback item={item} onSaved={onFeedbackSaved} />
      </div>
      {!compact && <aside className="min-w-0 border-t border-line p-5 xl:border-t-0 xl:border-l" aria-label="ดูคลิป">
        <h3 className="mb-3 font-semibold">ดูคลิปที่ติดตาม</h3><VideoPreview key={item.id} item={item} />
        <div className="mt-6 border-t border-line pt-4 text-sm"><h3 className="font-semibold">เกี่ยวกับคลิปนี้</h3>
          <p className="mt-2 text-muted">แพลตฟอร์ม: TikTok</p>
          <p className="mt-1 text-muted">เผยแพร่: {item.published_at ? formatDate(item.published_at) : 'ไม่ทราบเวลา'}</p>
          <p className="mt-1 text-muted">สถานะ: {postStatus(item)}</p></div>
      </aside>}
    </div>
  </div>;
}
