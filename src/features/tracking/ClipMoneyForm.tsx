import { useState, type FormEvent } from 'react';
import { post } from '../../api';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { controlStyles } from '../../components/uiStyles';
import { errorMessage } from '../../lib/presentation';
import { totalCost, type ClipMoney } from './clipMoney';
import { baht, perBahtText, type TrackedPost } from './tracking';

const fields: { key: keyof ClipMoney; label: string }[] = [
  { key: 'creator_cost', label: 'ค่าจ้าง KOL (บาท)' }, { key: 'product_cost', label: 'ค่าสินค้าที่ส่งให้ (บาท)' },
  { key: 'ad_cost', label: 'ค่าโฆษณา (บาท)' }, { key: 'sales_revenue', label: 'ยอดขาย (บาท)' }, { key: 'units_sold', label: 'ขายได้ (ชิ้น)' },
];

/** The campaign, costs and sales of our own clip, typed in by an operator. */
export function ClipMoneyForm({ item, money, campaigns, onSaved }: {
  item: TrackedPost; money: ClipMoney; campaigns: string[]; onSaved: () => void;
}) {
  const [campaign, setCampaign] = useState(item.campaign);
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(({ key }) => [key, money[key]?.toString() ?? ''])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const cost = totalCost(money);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await post(`jsw/tracking/posts/${item.id}/money/`, {
        campaign: campaign.trim(),
        ...Object.fromEntries(fields.map(({ key }) => [key, values[key] ? Number(values[key]) : null])),
      });
      setNotice('บันทึกแคมเปญ ต้นทุน และยอดขายแล้ว');
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-6 rounded-xl border border-line p-4" aria-labelledby={`money-${item.id}`}>
    <h3 id={`money-${item.id}`} className="font-semibold">แคมเปญ ต้นทุน และยอดขาย</h3>
    <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[['ต้นทุนรวม', baht(cost)], ['ยอดขาย', baht(money.sales_revenue)],
        ['ยอดขายต่อเงินที่ลง 1 บาท', perBahtText(cost && money.sales_revenue != null ? money.sales_revenue / cost : null)]].map(([label, value]) =>
        <div key={label} className="rounded-lg bg-sky-panel p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}
    </dl>
    <form onSubmit={submit} className="mt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">แคมเปญ
          <input type="text" maxLength={120} list={`campaigns-${item.id}`} autoComplete="off" value={campaign}
            onChange={(event) => setCampaign(event.target.value)} className={controlStyles + ' w-full'} />
        </label>
        <datalist id={`campaigns-${item.id}`}>{campaigns.map((name) => <option key={name} value={name} />)}</datalist>
        {fields.map(({ key, label }) => <label key={key} className="grid gap-1 text-sm font-semibold">{label}
          <input type="number" inputMode={key === 'units_sold' ? 'numeric' : 'decimal'} min="0" max={key === 'units_sold' ? 2000000000 : 9999999999}
            step={key === 'units_sold' ? 1 : 0.01} value={values[key]}
            onChange={(event) => { const { value } = event.target; setValues((previous) => ({ ...previous, [key]: value })); }}
            className={controlStyles + ' w-full'} />
        </label>)}
      </div>
      <Button type="submit" variant="primary" className="mt-3" disabled={busy}>{busy ? 'กำลังบันทึก' : 'บันทึก'}</Button>
    </form>
    <p className="mt-2 text-xs leading-5 text-muted">เว้นว่างถ้ายังไม่รู้ ใส่ 0 ถ้าไม่มีค่าใช้จ่าย · ยอดขายยังไม่หักต้นทุนสินค้าที่ขาย จึงไม่ใช่กำไร · เห็นเฉพาะผู้ดูแล</p>
    {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </section>;
}
