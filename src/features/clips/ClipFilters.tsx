import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../../components/Button';
import { controlStyles } from '../../components/uiStyles';
import { Select } from '../../components/Select';

interface ClipFiltersProps {
  query: string;
  brand: string;
  brands: string[];
  hasRunFilter: boolean;
  onSearch: (query: string) => void;
  onBrandChange: (brand: string) => void;
  onClearRun: () => void;
}

export function ClipFilters(props: ClipFiltersProps) {
  const { query, brand, brands, hasRunFilter, onSearch, onBrandChange, onClearRun } = props;
  const [draft, setDraft] = useState(query);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(query), [query]);

  function clearSearch() {
    setDraft('');
    onSearch('');
    input.current?.focus();
  }

  return <div className="clip-filters flex flex-wrap items-center gap-3.5 p-3.5">
    <form className="flex min-w-0 flex-[1_1_295px] items-center gap-2 max-[670px]:gap-[5px]" noValidate onSubmit={(event) => { event.preventDefault(); onSearch(draft.trim()); }}>
      <label className="sr-only" htmlFor="search-clips">ค้นหาคลิป</label><Search className="shrink-0 text-muted" size={18} aria-hidden="true" />
      <input className={`${controlStyles} min-w-0 flex-1 max-[670px]:px-2`} ref={input} id="search-clips" value={draft} onChange={(event) => setDraft(event.target.value)}
        placeholder="ค้นหาคลิป แบรนด์ หรือครีเอเตอร์" maxLength={150} />
      {(draft || query) && <button type="button" className="p-[5px] text-link hover:underline" onClick={clearSearch}>ล้าง</button>}
      <Button type="submit">ค้นหา</Button>
    </form>
    <div className="inline-flex items-center gap-2 text-[.88rem]">
      <label className="block font-[650]" htmlFor="brand">แบรนด์</label>
      <Select className={`${controlStyles} max-w-[min(260px,58vw)]`} id="brand" value={brand} onChange={(event) => onBrandChange(event.target.value)}>
        <option value="">ทุกแบรนด์</option>
        {brand && !brands.includes(brand) && <option>{brand}</option>}
        {brands.map((name) => <option key={name}>{name}</option>)}
      </Select>
    </div>
    {hasRunFilter && <Button onClick={onClearRun}>ดูคลิปจากทุกรอบ</Button>}
  </div>;
}
