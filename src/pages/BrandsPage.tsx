import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { brandModels } from '../features/sugar/brandModels';
import { useShots } from '../features/sugar/ProductViewer';
import { BrandStage, brandTint, heroModel } from '../features/brands/BrandStage';
import { BrandHero, Shot } from '../features/brands/BrandHero';
import { BrandIdentity } from '../features/brands/BrandScene';
import { brandIdentity } from '../features/brands/identity';
import { MarketActions, MarketSections, useHomeBrands } from '../features/brands/MarketSections';
import { ownItems } from '../features/brands/showcase';
import { api, post, type User } from '../api';
import { Alert } from '../components/Alert';
import { FormDialog } from '../components/FormDialog';
import { LinkedText } from '../components/LinkedText';
import { Loading } from '../components/Loading';
import { Toast } from '../components/Toast';
import { useConfirm } from '../components/useConfirm';
import { channelLabel, contextFields, groupProducts, isOwnBrand, lines, namedLine, ownFirst, priceParts, productFields, type BrandProduct, type BrandProfile, type FieldSpec } from '../features/brands/brands';
import { errorMessage, formatDate } from '../lib/presentation';
import '../styles/retro-library.css';
import '../styles/content.css';
import '../styles/briefs.css';
import '../styles/sight-look.css';

type Form = { title: string; path: string; fields: FieldSpec[]; values: Record<string, string>; done: string };
const brandName: FieldSpec = { key: 'name', label: 'ชื่อแบรนด์', max: 100 };

/** The last list, so coming back shows the shelf at once and refreshes behind it. */
let kept: BrandProfile[] | undefined;

export function BrandsPage({ user }: { user: User }) {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get('id')) || undefined;
  const allowed = user.operator;
  const [brands, setBrands] = useState(allowed ? kept : undefined);
  const [failure, setFailure] = useState('');
  const [form, setForm] = useState<Form>();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [ask, askDialog] = useConfirm();
  const [picked, setPicked] = useState('');
  const market = useHomeBrands();
  useEffect(() => { kept = brands ?? kept; }, [brands]);
  const brand = brands?.find((entry) => entry.id === id);

  const load = useCallback(() => api<{ brands: BrandProfile[] }>('content/brands/').then((result) => { setBrands(result.brands); setFailure(''); },
    (reason) => setFailure(errorMessage(reason))), []);
  useEffect(() => {
    if (!allowed) return;
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 10000);
    return () => window.clearInterval(timer);
  }, [allowed, load]);

  const show = (next: BrandProfile) => setBrands((list) => [...(list ?? []).filter((entry) => entry.id !== next.id), next].sort((a, b) => a.name.localeCompare(b.name)));
  const open = (next: Form) => { setError(''); setForm(next); };
  async function save(element: HTMLFormElement) {
    if (!form) return;
    const values = Object.fromEntries([...new FormData(element)].map(([key, value]) => [key, String(value)])
      .filter(([key, value]) => value !== (form.values[key] ?? ''))); // only what changed, so another admin's edit to a different field is kept
    if (!Object.keys(values).length && form.values.name) return setForm(undefined);
    if (!(values.name ?? form.values.name ?? '').trim()) return setError('ใส่ชื่อ');
    setBusy(true);
    setError('');
    try { const next = await post<BrandProfile>(form.path, values); show(next); setForm(undefined); setNotice(form.done); setParams({ id: String(next.id) }); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  const remove = (product: BrandProduct) => ask({ title: 'ลบสินค้านี้', confirmLabel: 'ลบสินค้า', description: `ลบ "${product.name}" ออกจากรายการถาวร บรีฟที่ใช้สินค้านี้ไปแล้วไม่เปลี่ยน`,
    onConfirm: () => { api<BrandProfile>(`content/brand-products/${product.id}/`, { method: 'DELETE' }).then((next) => { show(next); setNotice('ลบสินค้าแล้ว'); }, (reason) => setFailure(errorMessage(reason))); } });
  const removeBrand = (entry: BrandProfile) => ask({ title: 'ลบแบรนด์นี้', confirmLabel: 'ลบแบรนด์', description: `ลบ "${entry.name}" และสินค้า ${entry.products.length} รายการถาวร บรีฟที่ใช้ข้อมูลไปแล้วไม่เปลี่ยน`,
    onConfirm: () => { api(`content/brands/${entry.id}/`, { method: 'DELETE' }).then(() => { setParams({}); setNotice('ลบแบรนด์แล้ว'); return load(); }).catch((reason) => setFailure(errorMessage(reason))); } });

  const found = brand ? groupProducts(brand.products, search) : [];
  const groups = found.some(([name]) => name === category) ? found.filter(([name]) => name === category) : found;
  const missing = brand ? contextFields.filter((field) => !brand.data[field.key]).map((field) => field.label) : [];
  const facts = brand ? contextFields.filter((field) => ['audience', 'tone', 'avoid'].includes(field.key) && brand.data[field.key]) : [];
  const sources = brand ? [...new Set(brand.products.map((product) => product.source).filter(Boolean))] : [];
  const items = brand ? ownItems(brand, brandModels(brand.name)) : [];
  const shots = useShots((brands ?? []).flatMap((entry) => brandModels(entry.name).map((model) => model.id))) // all at once, so a brand opens with its pictures ready;
  const current = items.find((item) => item.key === picked) ?? items[0];
  const pains = items.filter((item) => item.problem);
  const sold = brand && market.brands?.find((entry) => entry.own_profile_id === brand.id);
  const pick = (key: string) => { setPicked(key); document.querySelector('.brand-hero')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const cards = <ul className="brand-cards">{ownFirst(brands ?? []).map((entry) => {
      const priced = entry.products.filter((product) => product.price).length;
      const model = brandModels(entry.name)[0];
      return <li key={entry.id}><Link to={`/brands?id=${entry.id}`}>{model && <Shot item={{ model: model.id, tint: model.tint }} shots={shots} />}<b>{entry.name}{isOwnBrand(entry) && <span className="brand-own">ร้านของเรา</span>}</b><p>{entry.data.about || 'ยังไม่มีคำอธิบาย'}</p>
        <small>{entry.products.length ? `สินค้า ${entry.products.length} รายการ` : 'ยังไม่มีรายการสินค้า'}{!!priced && ` · มีราคาไทย ${priced} รายการ`}</small></Link></li>;
    })}</ul>;
  const addBrand = user.operator && <button type="button" className="btn btn--primary" onClick={() => open({ title: 'เพิ่มแบรนด์', path: 'content/brands/', fields: [brandName], values: {}, done: 'เพิ่มแบรนด์แล้ว' })}><Plus size={16} aria-hidden="true" />เพิ่มแบรนด์</button>;
  return <>
    {!!brands?.length && <BrandStage brands={brands} open={brand} tint={brand && (current?.tint ?? brandTint(brand))} action={addBrand}
      model={brand && current ? current.model ?? `plain|${brand.id}|${brand.name}` : undefined} onOpen={(next) => setParams({ id: String(next) })} flat={<div className="home-wrap brand-flat"><header><h1>Our Brand</h1>{addBrand}</header>{cards}</div>}>
      {brand && <BrandHero key={brand.id} name={brand.name} badge={isOwnBrand(brand) && <span className="brand-own">ร้านของเรา</span>} lead={brand.data.about}
      items={items} current={current} standIn={heroModel(brand)} staged shots={shots} onPick={setPicked}
      bar={<><button type="button" className="btn" onClick={() => { setSearch(''); setCategory(''); setParams({}); }}><ArrowLeft size={16} aria-hidden="true" />แบรนด์ทั้งหมด</button>
        <p>{brand.updated_by ? `${brand.updated_by} แก้ล่าสุด ${formatDate(brand.updated_at)}` : 'ข้อมูลเริ่มต้นจากเว็บแบรนด์และร้านในไทย'}</p>
        {user.operator && <><button type="button" className="btn" onClick={() => removeBrand(brand)}><Trash2 size={16} aria-hidden="true" />ลบแบรนด์</button>
          <button type="button" className="btn" onClick={() => open({ title: `แก้ข้อมูล ${brand.name}`, path: `content/brands/${brand.id}/`, fields: [brandName, ...contextFields], values: { ...brand.data, name: brand.name }, done: 'บันทึกข้อมูลแบรนด์แล้ว' })}>
            <Pencil size={16} aria-hidden="true" />แก้ข้อมูลแบรนด์</button></>}</>}>
      {sold?.run_id ? <MarketActions brand={sold} /> : <Link className="btn btn--primary" to={`/compare?brands=-${brand.id}`}>เทียบกับคู่แข่ง</Link>}</BrandHero>}</BrandStage>}
    <div className="home-wrap run-page content briefs sight-look brand-page" data-bare={!brand || undefined}>
    {brands && !brands.length && <p className="content__empty">ยังไม่มีแบรนด์ {addBrand}</p>}
    {!allowed && <p className="content__empty">หน้านี้สำหรับผู้ดูแล ถ้าต้องการสิทธิ์ ให้แจ้งผู้ดูแลหลักตั้งบัญชีของคุณเป็นผู้ดูแล</p>}
    {failure && <div className="content__failure"><Alert className="mb-0">{failure}</Alert><button type="button" className="btn" onClick={() => void load()}>โหลดอีกครั้ง</button></div>}
    {allowed && !brands && !failure && <Loading label="กำลังโหลดข้อมูลแบรนด์" />}
    {brands && id && !brand && <p className="content__empty">ไม่พบแบรนด์นี้ อาจถูกลบไปแล้ว</p>}
    {brand && <>
      {pains.length > 1 && <section className="brand-block"><h2>เลือกสินค้าจากปัญหาของลูกค้า</h2>
        <ul className="brand-pains">{pains.map((item) => <li key={item.key}><button type="button" onClick={() => pick(item.key)}><Shot item={item} shots={shots} />
          <b>{item.problem}</b><span><b>{item.name}</b>{item.benefit}</span></button></li>)}</ul></section>}
      {!!lines(brand.data.links).length && <ul className="brand-links" aria-label="ช่องทางของแบรนด์">{lines(brand.data.links).map((line) => { const label = channelLabel(line);
        return <li key={line}>{label ? <a href={line} target="_blank" rel="noreferrer noopener">{label}</a> : line}</li>; })}</ul>}
      {brandIdentity(brand.name) && <BrandIdentity name={brand.name} look={brandIdentity(brand.name)!} />}
      <div className="brief-groups brand-context">
        {brand.data.highlights && <section><h2>ไลน์สินค้าและจุดเด่น</h2><dl className="brand-lines">{lines(brand.data.highlights).map((line) => { const { name, text } = namedLine(line);
          return <div key={line} data-plain={!name || undefined}>{name && <dt>{name}</dt>}<dd><LinkedText text={text} /></dd></div>; })}</dl></section>}
        {(!!facts.length || user.operator && !!missing.length) && <section><h2>ก่อนเขียนคอนเทนต์</h2><dl>{facts.map((field) => <div key={field.key} className="brief-field" data-caution={field.key === 'avoid' || undefined}><dt>{field.label}</dt>
          <dd>{lines(brand.data[field.key]).map((line) => <p key={line}><LinkedText text={line} /></p>)}</dd></div>)}</dl>
          {user.operator && !!missing.length && <p className="brand-missing">ยังไม่ได้ใส่{missing.join(', ')} เพิ่มได้ที่ปุ่มแก้ข้อมูลแบรนด์</p>}</section>}
      </div>
      {sold && <MarketSections brand={sold} />}
      <div className="brand-products__head"><div><h2>สินค้า {brand.products.length} รายการ</h2>{!!sources.length && <p>{sources.join(' · ')}</p>}</div>
        {!!brand.products.length && <input type="search" className="input" aria-label="ค้นหาสินค้า" placeholder="ค้นหาสินค้า" value={search} onChange={(event) => setSearch(event.target.value)} />}
        {user.operator && <button type="button" className="btn btn--primary" onClick={() => open({ title: 'เพิ่มสินค้า', path: `content/brands/${brand.id}/products/`, fields: productFields, values: {}, done: 'เพิ่มสินค้าแล้ว' })}><Plus size={16} aria-hidden="true" />เพิ่มสินค้า</button>}</div>
      {found.length > 1 && <div className="brief-suggest brand-filter" role="group" aria-label="เลือกหมวดสินค้า">
        <button type="button" className="btn" aria-pressed={groups === found} onClick={() => setCategory('')}>ทั้งหมด</button>
        {found.map(([name, list]) => <button key={name} type="button" className="btn" aria-pressed={groups !== found && name === category} onClick={() => setCategory(name)}>{name} {list.length}</button>)}</div>}
      {!groups.length && <p className="content__empty">{search ? 'ไม่พบสินค้าที่ค้นหา' : 'ยังไม่มีรายการสินค้า'}</p>}
      {groups.map(([name, products]) => { const priced = products.filter((product) => product.price).length;
        return <section key={name} className="brand-group"><h3>{name} <small>{products.length} รายการ · {priced ? `มีราคาไทย ${priced} รายการ` : 'ยังไม่มีราคาไทย'}</small></h3>
        <ul>{products.map((product) => { const price = priceParts(product.price);
          return <li key={product.id}>
            <div><b>{product.link ? <a href={/^https?:\/\//.test(product.link) ? product.link : undefined} target="_blank" rel="noreferrer noopener">{product.name}</a> : product.name}</b>
              {product.info && <p>{product.info}</p>}{product.selling && <p className="brand-selling"><b>จุดขาย</b> {product.selling}</p>}</div>
            <div className="brand-price">{product.price && <><b>{price.now}</b>{price.usual && <small>ปกติ {price.usual}</small>}</>}
              {user.operator && <span className="brand-tools">
                <button type="button" aria-label={`แก้ ${product.name}`} onClick={() => open({ title: 'แก้สินค้า', path: `content/brand-products/${product.id}/`, fields: productFields, values: { ...product, id: '' }, done: 'บันทึกสินค้าแล้ว' })}><Pencil size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`ลบ ${product.name}`} onClick={() => remove(product)}><Trash2 size={16} aria-hidden="true" /></button></span>}</div>
          </li>; })}</ul></section>; })}
    </>}
    {form && <FormDialog title={form.title} submitLabel="บันทึก" busyLabel="กำลังบันทึก…" busy={busy} onClose={() => setForm(undefined)} onSubmit={(element) => void save(element)}>
      {form.fields.map((field) => { const shared = { id: `brand-${field.key}`, name: field.key, maxLength: field.max, placeholder: field.hint, defaultValue: form.values[field.key] ?? '' };
        return <div key={field.key} className="sv-form__field"><label htmlFor={shared.id}>{field.label}</label>
          {field.rows ? <textarea {...shared} className="textarea" rows={field.rows} /> : <input {...shared} className="input" />}</div>; })}
      {error && <p role="alert" className="content-error">{error}</p>}</FormDialog>}
    {askDialog}<Toast message={notice} onClose={() => setNotice('')} />
    </div>
  </>;
}
