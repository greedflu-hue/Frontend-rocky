import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Select } from '../../components/Select';
import { briefProduct, groupProducts, type BrandProfile } from './brands';

/** Copies a product from the brand pages into one product slot of a brief; the text stays editable there. */
export function ProductPicker({ slot, brands, brandName, productName, onPick }: {
  slot: number; brands: BrandProfile[]; brandName: string; productName: string; onPick: (fields: Record<string, string>) => void;
}) {
  const [chosen, setChosen] = useState('');
  const brand = brands.find((entry) => chosen ? String(entry.id) === chosen : entry.name === brandName);
  const product = brand?.products.find((entry) => entry.name === productName);
  return <div className="brief-picker">
    <div className="sv-form__field"><label htmlFor={`pick-brand-${slot}`}>เลือกจาก Our Brand</label>{brand && <Link to={`/brands?id=${brand.id}`} aria-label={`ดูข้อมูลแบรนด์ ${brand.name}`}>ดูแบรนด์</Link>}
      <Select id={`pick-brand-${slot}`} value={brand ? String(brand.id) : ''} onChange={(event) => setChosen(event.target.value)}>
        <option value="">เลือกแบรนด์</option>{brands.filter((entry) => entry.products.length).map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</Select></div>
    {brand && <div className="sv-form__field"><label htmlFor={`pick-product-${slot}`}>สินค้า</label>
      <Select id={`pick-product-${slot}`} value={product ? String(product.id) : ''} onChange={(event) => {
        const next = brand.products.find((entry) => String(entry.id) === event.target.value);
        if (next) onPick(briefProduct(slot, brand, next));
      }}><option value="" disabled>เลือกสินค้า</option>{groupProducts(brand.products, '').map(([category, list]) => <optgroup key={category} label={category}>
        {list.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</optgroup>)}</Select></div>}
  </div>;
}
