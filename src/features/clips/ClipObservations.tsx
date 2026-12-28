import type { Observation } from '../../api';
import { DataTable } from '../../components/DataTable';
import { panelStyles } from '../../components/uiStyles';
import { amount } from '../../lib/clipMetrics';
import { formatDate } from '../../lib/presentation';

export function ClipObservations({ observations }: { observations: Observation[] }) {
  return (
    <section className={panelStyles}>
      <h2 className="px-[16px] py-3 text-[1.15rem] font-semibold">สถิติตามรอบ</h2>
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
    </section>
  );
}
