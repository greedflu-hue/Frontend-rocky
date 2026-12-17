import { useState } from 'react';
import { ScrollHint } from '../../components/ScrollHint';
import { Select } from '../../components/Select';
import { controlStyles, panelStyles } from '../../components/uiStyles';
import { moneyBy } from './clipMoney';
import { baht, perBahtText, type TrackedPost } from './tracking';

/** What each campaign or KOL cost and sold. Only operators get the figures from the server. */
export function MoneySummary({ posts }: { posts: TrackedPost[] }) {
  const [key, setKey] = useState<'campaign' | 'kol_name'>('campaign');
  const groups = moneyBy(posts, key);
  const label = key === 'campaign' ? 'แคมเปญ' : 'KOL / ช่อง';
  if (!moneyBy(posts, 'campaign').length) return null;

  return <section className={`${panelStyles} track-panel mb-6 p-4 sm:p-5`} aria-labelledby="money-title">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="money-title" className="font-semibold">ต้นทุนและยอดขาย</h2>
        <p className="mt-1 text-xs leading-5 text-muted">รวมจากคลิปของทีมใน 100 คลิปล่าสุด · ยอดขายต่อ 1 บาทคิดเฉพาะคลิปที่ใส่ทั้งต้นทุนและยอดขาย</p>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-muted">ดูแยกตาม</span>
        <Select value={key} onChange={(event) => setKey(event.target.value === 'kol_name' ? 'kol_name' : 'campaign')}
          className={`${controlStyles} w-full text-sm`}>
          <option value="campaign">แคมเปญ</option>
          <option value="kol_name">KOL / ช่อง</option>
        </Select>
      </label>
    </div>
    <div className="mt-4"><ScrollHint><div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <caption className="sr-only">ต้นทุนและยอดขาย แยกตาม {label}</caption>
        <thead className="bg-canvas text-xs text-muted">
          <tr>
            <th scope="col" className="p-3">{label}</th>
            <th scope="col" className="p-3">คลิป</th>
            <th scope="col" className="p-3">ต้นทุนรวม</th>
            <th scope="col" className="p-3">ยอดขาย</th>
            <th scope="col" className="p-3">ยอดขายต่อ 1 บาท</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => <tr key={group.name.toLocaleLowerCase()} className="border-t border-line">
            <th scope="row" className="p-3 font-semibold wrap-anywhere">{group.name || 'ยังไม่ระบุ'}</th>
            <td className="p-3 tabular-nums">{group.clips}</td>
            <td className="p-3 tabular-nums">{baht(group.cost)}</td>
            <td className="p-3 tabular-nums">{baht(group.sales)}</td>
            <td className="p-3 tabular-nums"><span className="font-semibold">{perBahtText(group.perBaht)}</span>
              <span className="block text-xs text-muted">จาก {group.compared}/{group.clips} คลิป</span></td>
          </tr>)}
        </tbody>
      </table>
    </div></ScrollHint></div>
  </section>;
}
