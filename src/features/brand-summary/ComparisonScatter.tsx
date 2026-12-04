import type { ComparisonAnalytics } from '../../api';

export function ComparisonScatter({ analytics }: { analytics: ComparisonAnalytics }) {
  const points = analytics.brands.filter((brand) =>
    brand.average_views.value !== null && brand.revenue_per_1000_views.value !== null);
  const maxViews = Math.max(0, ...points.map((brand) => brand.average_views.value ?? 0));
  const maxRevenue = Math.max(0, ...points.map((brand) => brand.revenue_per_1000_views.value ?? 0));
  const format = (value: number) => value.toLocaleString('th-TH', { maximumFractionDigits: 2 });
  return <section className="cmp-scatter" aria-labelledby="comparison-chart-title">
    <h3 id="comparison-chart-title">วิวเฉลี่ย vs รายได้ต่อ 1,000 วิว</h3>
    <p>แต่ละจุดคือหนึ่งแบรนด์ ใช้เฉพาะคลิปที่ยืนยันวันโพสต์ในช่วง ตัวเลขและจำนวนคลิปที่ใช้ดูได้จากตารางด้านบน</p>
    {points.length ? <>
      <svg viewBox="0 0 640 300" role="img" aria-labelledby="comparison-chart-title comparison-chart-description">
        <desc id="comparison-chart-description">แกนนอนคือวิวเฉลี่ย แกนตั้งคือรายได้ต่อ 1,000 วิว รายละเอียดอยู่ในตารางเปรียบเทียบและรายการใต้กราฟ</desc>
        <path d="M75 40 V240 H595" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="68" y="244" textAnchor="end">0</text>
        <text x="68" y="45" textAnchor="end">{format(maxRevenue)}</text>
        <text x="75" y="262">0</text>
        <text x="595" y="262" textAnchor="end">{format(maxViews)}</text>
        <text x="345" y="290" textAnchor="middle">วิวเฉลี่ย</text>
        <text x="14" y="130" textAnchor="middle" transform="rotate(-90 14 130)">บาท / 1,000 วิว</text>
        {points.map((brand, index) => {
          const x = 75 + (maxViews ? (brand.average_views.value ?? 0) / maxViews : 0) * 520;
          const y = 240 - (maxRevenue ? (brand.revenue_per_1000_views.value ?? 0) / maxRevenue : 0) * 200;
          return <g key={brand.brand_id}>
            <title>{brand.brand_name}: {format(brand.average_views.value ?? 0)} วิวเฉลี่ย, {format(brand.revenue_per_1000_views.value ?? 0)} บาทต่อ 1,000 วิว</title>
            <circle cx={x} cy={y} r="7" fill="var(--brick)" stroke="var(--ink)" strokeWidth="2" />
            <text x={x + 10} y={y - 8}>{index + 1}</text>
          </g>;
        })}
      </svg>
      <ul>{points.map((brand, index) => <li key={brand.brand_id}>
        {index + 1}. {brand.brand_name} · {format(brand.average_views.value ?? 0)} วิวเฉลี่ย · {format(brand.revenue_per_1000_views.value ?? 0)} บาท/1,000 วิว
      </li>)}</ul>
    </> : <p>ข้อมูลไม่พอสำหรับวาดกราฟ</p>}
    {points.length < analytics.brands.length && <p>ไม่แสดง {analytics.brands.length - points.length} แบรนด์ที่ข้อมูลไม่พอคำนวณจุด</p>}
  </section>;
}
