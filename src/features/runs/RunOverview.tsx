import { Radio } from 'lucide-react';
import type { Run, SavedBrand } from '../../api';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate, statusLabel } from '../../lib/presentation';
import { stageLabels } from './RunSelectionForm';

export function RunOverview({ featured, workerOnline, savedBrands }: { featured?: Run; workerOnline?: boolean; savedBrands?: SavedBrand[] }) {
  const completed = featured?.status === 'complete';

  return <section className="run-overview" aria-labelledby="latest-title">
    <div className="run-overview__main">
      <div className="run-overview__head"><div><span className="eyebrow">02 · LIVE STATUS</span><h2 id="latest-title">รอบล่าสุด</h2></div>
        <span className="run-overview__worker" data-online={workerOnline === true}><Radio size={15} aria-hidden="true" />{workerOnline !== undefined ? (workerOnline ? 'บอทออนไลน์' : 'บอทออฟไลน์') : 'กำลังตรวจสถานะบอท'}</span>
      </div>
      {featured ? <>
        <div className="flex flex-wrap items-center gap-2.5"><StatusBadge state={featured.active ? featured.phase : featured.status} /><time className="text-[.8rem] text-muted" dateTime={featured.created_at}>{formatDate(featured.created_at)}</time></div>
        <p className="min-h-[3em] py-[.7rem] text-muted wrap-anywhere" role="status">{featured.stop_requested && featured.active
          ? 'ส่งคำขอหยุดแล้ว กำลังรอให้บอทปิดงาน'
          : featured.message || (featured.active ? statusLabel(featured.phase) : statusLabel(featured.status))}</p>
        {featured.selection && <div className="mb-3 text-sm text-muted">
          <p>{featured.selection.brands.map((brand) => brand.name || savedBrands?.find((item) => item.id === brand.id)?.name || 'รออ่านชื่อแบรนด์').join(' · ')}</p>
          <p className="mt-1">{featured.selection.stages.map((stage) => stageLabels[stage]).join(' · ')}</p>
        </div>}
      </> : <p className="min-h-[3em] py-[.7rem] text-muted wrap-anywhere" role="status">{workerOnline !== undefined ? 'เลือกแบรนด์เพื่อเริ่มรอบแรก' : 'กำลังโหลดรอบการทำงาน'}</p>}
      <div className="run-overview__steps" aria-label="ขั้นตอนของงาน">
        {[
          { label: 'ดึงคลิป', current: ['starting', 'waiting_login', 'scraping'].includes(featured?.phase || '') },
          { label: 'ส่งเข้า backend', current: featured?.phase === 'uploading' },
          { label: 'วิเคราะห์', current: featured?.phase === 'analyzing', skipped: featured?.selection && !featured.selection.stages.includes('gemini') },
        ].map((step) => {
          const active = !step.skipped && (completed || (featured?.active && step.current));
          return (
            <span key={step.label} className="run-overview__step" data-active={!!active}>
              <i aria-hidden="true" />
              {step.label}{step.skipped && ' · ข้าม'}
            </span>
          );
        })}
      </div>
    </div>
    <dl className="run-overview__metrics">
      {[['ข้อมูลคลิป', featured?.clips], ['วิดีโอพร้อมดู', featured?.videos], ['รายงาน Gemini', featured?.reports]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
    </dl>
  </section>;
}
