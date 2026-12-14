import { useEffect, useId, useState } from 'react';
import { api } from '../../api';
import { errorMessage, formatDate } from '../../lib/presentation';
import { Select } from '../../components/Select';

type ModelAvailability = {
  status: 'ok' | 'unknown' | 'stale' | 'missing_key' | 'check_failed';
  checked_at: string | null;
  worker_online?: boolean;
  models: Record<string, 'listed' | 'not_listed' | 'unsupported' | 'unknown'>;
};

const modelStatusLabels: Record<ModelAvailability['models'][string], string> = {
  listed: 'พบ · รองรับสร้างข้อความ',
  not_listed: 'ไม่พบในรายการ',
  unsupported: 'ไม่รองรับสร้างข้อความ',
  unknown: 'ยังไม่ทราบ',
};

const checkStatusLabels: Record<ModelAvailability['status'], string> = {
  ok: 'ตรวจรายการโมเดลจาก Gemini แล้ว',
  unknown: 'ยังไม่มีผลตรวจจาก worker',
  stale: 'ผลตรวจเก่าแล้ว กรุณารอ worker ตรวจใหม่',
  missing_key: 'worker ยังไม่ได้ตั้ง Gemini API key',
  check_failed: 'worker ตรวจรายการโมเดลจาก Gemini ไม่สำเร็จ',
};

export function SummaryModelSelector({ models, model, error, disabled, onChange, onRetry }: {
  models: string[] | undefined;
  model: string;
  error: string;
  disabled: boolean;
  onChange: (model: string) => void;
  onRetry: () => void;
}) {
  const id = useId();
  const [availability, setAvailability] = useState<ModelAvailability>();
  const [availabilityError, setAvailabilityError] = useState('');
  const hasModels = !!models;

  useEffect(() => {
    if (!hasModels) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const result = await api<ModelAvailability>('brand-summary/model-availability/', { signal: controller.signal });
        if (!controller.signal.aborted) { setAvailability(result); setAvailabilityError(''); }
      } catch (failure) {
        if (!controller.signal.aborted) { setAvailability(undefined); setAvailabilityError(errorMessage(failure)); }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(() => void poll(), 30000);
    }
    void poll();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [hasModels]);

  return <div className="field">
    <label htmlFor={id}>โมเดลสำหรับสรุปแบรนด์</label>
    <p className="cmp-hint">โมเดลมีต้นทุนและคุณภาพต่างกัน ตรวจราคาและสิทธิ์ของบัญชีก่อนยืนยันส่ง</p>
    <a className="cmp-link" href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noreferrer">ตรวจราคา Gemini (เปิดแท็บใหม่)</a>
    {error ? <div>
      <div className="alert alert--error cmp-notice" role="alert">โหลดรายการโมเดลไม่สำเร็จ: {error}</div>
      <button type="button" className="btn" disabled={disabled} onClick={onRetry}>ลองโหลดโมเดลอีกครั้ง</button>
    </div> : <Select id={id} className="select" value={model} disabled={disabled || !models}
      onChange={(event) => onChange(event.target.value)}>
      {!models && <option value="">กำลังโหลดรายการโมเดล</option>}
      {models?.map((item) => <option key={item} value={item}>
        {item} · {modelStatusLabels[availability?.models[item] ?? 'unknown']}
      </option>)}
    </Select>}
    {models && <div className="cmp-hint" role="status">
      {availabilityError ? `ตรวจสถานะโมเดลไม่ได้: ${availabilityError}`
        : availability ? `${checkStatusLabels[availability.status]}${availability.checked_at ? ` · ตรวจล่าสุด ${formatDate(availability.checked_at)}` : ''}`
          : 'กำลังโหลดสถานะโมเดล'}
      <p>สถานะเป็นข้อมูลประกอบ ยังเลือกได้ การพบโมเดลไม่รับประกันสิทธิ์ โควตา หรือความสำเร็จเมื่อส่งจริง</p>
      {availability && typeof availability.worker_online === 'boolean' && <p>
        {availability.worker_online ? 'ตัวรับงานสรุปออนไลน์' : 'ตัวรับงานสรุปยังไม่มี heartbeat ล่าสุด งานใหม่อาจค้างรอ'}
        {' · แยกจากตัวดึงข้อมูลและตัวติดตามคลิป'}
      </p>}
    </div>}
  </div>;
}
