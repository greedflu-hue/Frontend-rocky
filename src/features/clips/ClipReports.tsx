import type { Observation, Report } from '../../api';
import { formatDate } from '../../lib/presentation';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { Select } from '../../components/Select';
import { LazyViewer } from './LazyViewer';

type Choice = { value: string; label: string; report?: Report };

export function ClipReports({ reports, observations, length, value, onChange }: {
  length: number | null; reports: Report[]; observations: Observation[]; value: string | null; onChange: (value: string) => void;
}) {
  const observationsById = new Map(observations.map((item) => [item.id, item]));
  const runs = new Map<string, Choice>();
  for (const observation of observations) {
    if (!runs.has(observation.run_id)) {
      runs.set(observation.run_id, {
        value: 'run:' + observation.run_id, label: formatDate(observation.taken_at),
      });
    }
  }

  const additional: Choice[] = [];
  for (const report of reports) {
    const observation = report.observation_id === null ? undefined : observationsById.get(report.observation_id);
    const run = observation && runs.get(observation.run_id);
    if (report.source === 'gemini' && run) {
      run.report ??= report;
    } else {
      additional.push({
        value: 'report:' + report.id,
        label: (report.source === 'team' ? report.author || 'สมาชิกทีม' : 'Gemini') + ' · ' + formatDate(report.created_at),
        report,
      });
    }
  }

  const byRun = [...runs.values()];
  const choices = [...byRun, ...additional];
  const selected = choices.find((choice) => choice.value === value) ??
    byRun.find((choice) => choice.report) ?? additional[0] ?? byRun[0];
  const report = selected?.report;

  return <section className={panelStyles + ' p-[18px]'} aria-labelledby="clip-report-title">
    <h2 id="clip-report-title" className="text-[1.15rem] font-[750]">รายงานวิเคราะห์</h2>
    {selected ? <>
      <div className="mt-3 grid gap-1.5">
        <label htmlFor="clip-report-round" className="text-sm font-bold">เลือกรอบหรือรายงาน</label>
        <Select id="clip-report-round" className={controlStyles + ' min-w-0 w-full text-sm'}
          value={selected.value} onChange={(event) => onChange(event.currentTarget.value)}>
          {byRun.length > 0 && <optgroup label="รอบการวิเคราะห์ด้วย Gemini">
            {byRun.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </optgroup>}
          {additional.length > 0 && <optgroup label="รายงานเพิ่มเติม">
            {additional.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </optgroup>}
        </Select>
      </div>
      {report ? <article className="mt-4 border-t border-line pt-[13px]" key={report.id}>
        <h3 className="font-[750]">{report.source === 'gemini' ? 'Gemini' : report.author || 'สมาชิกทีม'}</h3>
        <small className="text-muted">{formatDate(report.created_at)}{report.model && ' · ' + report.model}</small>
        <p className="mt-2 leading-[1.6] whitespace-pre-wrap wrap-anywhere">{report.text}</p>
        <LazyViewer guess={report.lazy_viewer} length={length} />
      </article> : <p className="mt-4 text-muted" role="status">รอบนี้ยังไม่มีรายงาน Gemini</p>}
    </> : <p className="mt-3 text-muted">ยังไม่มีรายงานสำหรับคลิปนี้</p>}
  </section>;
}
