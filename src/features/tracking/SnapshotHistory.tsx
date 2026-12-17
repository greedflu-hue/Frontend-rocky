import { useState } from 'react';
import { Button } from '../../components/Button';
import { ScrollHint } from '../../components/ScrollHint';
import { formatDate } from '../../lib/presentation';
import { metrics, postTitle, valueText, type TrackedPost } from './tracking';

const SHOWN = 10;

/** Every collected figure, newest first. A clip gets 48 rows a day, so only the latest show until asked. */
export function SnapshotHistory({ item }: { item: TrackedPost }) {
  const [showAll, setShowAll] = useState(false);
  const rows = [...item.snapshots].reverse();
  return <section className="mt-7" aria-label="ประวัติยอดที่เก็บ">
    <h3 className="font-semibold">ประวัติยอดที่เก็บ</h3>
    {rows.length === 0 ? <p className="mt-2 text-sm text-muted">ยังไม่มีผลที่เก็บได้</p> : <>
      <div className="mt-3"><ScrollHint><div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-sm">
        <caption className="sr-only">ประวัติยอดที่เก็บได้จริงของ {postTitle(item)}</caption>
        <thead className="bg-canvas text-xs text-muted"><tr><th scope="col" className="p-3">เวลาที่เก็บ</th>
          {metrics.map((m) => <th scope="col" key={m.key} className="p-3">{m.label}</th>)}</tr></thead>
        <tbody>{(showAll ? rows : rows.slice(0, SHOWN)).map((snapshot, i) => <tr key={`${snapshot.checked_at}-${i}`} className="border-t border-line">
          <td className="p-3">{formatDate(snapshot.checked_at)}</td>
          {metrics.map((m) => <td key={m.key} className="p-3 tabular-nums">{valueText(snapshot[m.key])}</td>)}</tr>)}</tbody>
      </table></div></ScrollHint></div>
      {rows.length > SHOWN && <div className="mt-4"><Button aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
        {showAll ? `ย่อเหลือ ${SHOWN} ครั้งล่าสุด` : `ดูทั้งหมด ${rows.length} ครั้ง`}</Button></div>}
    </>}
  </section>;
}
