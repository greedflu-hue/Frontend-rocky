import { useState, type FormEvent } from 'react';
import { post } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { controlStyles } from '../../components/uiStyles';
import { watchedText } from '../../lib/clipMetrics';
import { errorMessage } from '../../lib/presentation';
import { platforms, type TrackedPost } from './tracking';

/** The real average watch time of our own clip, copied from the platform's own studio. */
export function WatchTime({ item, onSaved }: { item: TrackedPost; onSaved: () => void }) {
  const [value, setValue] = useState(item.average_watch_seconds?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await post(`jsw/tracking/posts/${item.id}/watch-time/`, { seconds: value.trim() ? Number(value) : null });
      setNotice(value.trim() ? 'บันทึกเวลาดูเฉลี่ยแล้ว' : 'ลบเวลาดูเฉลี่ยแล้ว');
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-6 rounded-xl border border-line p-4" aria-labelledby={`watch-time-${item.id}`}>
    <h3 id={`watch-time-${item.id}`} className="font-semibold">เวลาดูเฉลี่ย</h3>
    <p className="mt-1 text-xl font-semibold">{item.average_watch_seconds
      ? watchedText(item.average_watch_seconds, item.duration_seconds) : 'ยังไม่ได้ใส่'}</p>
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-sm font-semibold">เวลาดูเฉลี่ย (วินาที)
        <input type="number" inputMode="decimal" min="0.1" max="3600" step="0.1" value={value}
          onChange={(event) => setValue(event.target.value)} className={controlStyles + ' w-36'} />
      </label>
      <Button type="submit" variant="primary" disabled={busy || (!value.trim() && item.average_watch_seconds == null)}>บันทึก</Button>
    </form>
    <p className="mt-2 text-xs leading-5 text-muted">ดูได้ใน {platforms[item.platform]?.studio} · เว้นว่างแล้วกดบันทึกเพื่อลบ</p>
    {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </section>;
}
