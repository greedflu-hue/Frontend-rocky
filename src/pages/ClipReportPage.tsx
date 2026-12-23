import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, type LazyViewerGuess, type Observation } from '../api';
import { Alert } from '../components/Alert';
import { amount, amountNumber } from '../lib/clipMetrics';
import { ClipMarks, ClipTable, type ClipRow } from '../features/clips/ClipTable';
import { bestSeller, shortNumber, sortRows } from '../features/home/homeTable';
import { ClipMeta } from '../features/clips/ClipMeta';
import { ProductPanel } from '../features/clips/ProductPanel';
import { LazyViewer } from '../features/clips/LazyViewer';
import { ClipCover } from '../features/clips/ClipCover';
import { clipAnalysis, unmarked } from '../features/clips/clipAnalysis';
import { VideoPanel } from '../features/clips/VideoPanel';
import { featuredBrands, featuredRank } from '../lib/featuredBrands';
import { errorMessage, formatDate } from '../lib/presentation';
import '../styles/clip-report.css';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';

type Brand = { id: number; name: string };
type ReportClip = Observation & { has_video: boolean; analysis: { text: string; model: string; lazy_viewer: LazyViewerGuess | null } | null };
type BrandReport = { brand: Brand; run_id: string | null; run_date: string | null; clips: ReportClip[] };

function ClipNumbers({ clip }: { clip: ReportClip }) {
  return <dl className="clip-report__metrics">
    <div><dt>ยอดวิว</dt><dd>{amount(clip.views, 'วิว')}</dd></div>
    <div><dt>ยอดขาย</dt><dd>{amount(clip.sales, 'ชิ้น')}</dd></div>
    <div><dt>รายได้</dt><dd>{amount(clip.revenue)}</dd></div>
  </dl>;
}

function ProductDetails({ clip }: { clip: ReportClip }) {
  // Same panel as the clip page; the text block below is for clips saved before products were collected.
  const field = clip.fields.find((item) => /สินค้า|product/i.test(item.label));
  const image = field?.image_urls[0];
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [image]);
  if (clip.product) return <ProductPanel observations={[clip]} />;
  return <div className="clip-report-product">
    {image && !broken && <img src={image} alt="ภาพสินค้าจากข้อมูลที่เก็บ" referrerPolicy="no-referrer"
      onError={() => setBroken(true)} />}
    <div><strong>สินค้า</strong>
      <p>{field?.value.trim() || 'ไม่มีรายละเอียดสินค้าเป็นข้อความในข้อมูลที่เก็บ'}</p>
      {image && broken && <small>โหลดภาพสินค้าไม่ได้</small>}
    </div>
  </div>;
}

function ClipPopup({ clip, onClose }: { clip: ReportClip; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const analysis = clipAnalysis(clip.analysis?.text || '');
  const sections = [
    ['สรุปและธีม', analysis.summary], ['Hook ต้นคลิป', unmarked(analysis.hook)],
    ['จุดเด่น', unmarked(analysis.highlights)], ['ไอเดียต่อยอด', analysis.idea],
  ];

  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return <dialog ref={dialog} className="clip-report-dialog" aria-labelledby="clip-report-dialog-title"
    onPointerDown={(event) => {
      // The backdrop reports the dialog as target; a drag that starts inside must not close it.
      const box = event.currentTarget.getBoundingClientRect();
      pressedOutside.current = event.target === event.currentTarget
        && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)
        && !event.currentTarget.querySelector(':popover-open');
    }}
    onClick={(event) => { if (pressedOutside.current && event.target === event.currentTarget) close(); }}
    onKeyDownCapture={(event) => {
      if (event.key === 'Escape' && !document.fullscreenElement) {
        event.preventDefault();
        // An open popover takes Escape first.
        const popover = dialog.current?.querySelector<HTMLElement>(':popover-open');
        if (popover) popover.togglePopover(false);
        else close();
      }
    }}
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="clip-report-dialog__header">
      <h2 id="clip-report-dialog-title">รายละเอียดคลิป {String(clip.clip_rank).padStart(2, '0')}</h2>
      <button type="button" className="clip-report-dialog__close" onClick={close} autoFocus aria-label="ปิดรายละเอียดคลิป">
        <X size={20} aria-hidden="true" />
      </button>
    </div>
    <div className="clip-report-dialog__body">
      <div className="clip-report-dialog__top">
        <div className="clip-report-dialog__video"><VideoPanel clipId={clip.clip_id} hasVideo={clip.has_video} /></div>
        <div className="clip-report-dialog__info">
          <span className="clip-report__brand-tag">{clip.brand}</span>
          <h3>{clip.title || 'คลิปไม่มีชื่อ'}</h3>
          <p className="clip-report__muted">{clip.creator || 'ไม่ระบุครีเอเตอร์'}</p>
          <ClipMeta clip={clip} />
          <ClipNumbers clip={clip} />
          <ProductDetails clip={clip} />
          <Link className="clip-report__link" to={`/clips/${clip.clip_id}?report=run:${clip.run_id}`}>
            เปิดรายงานต้นฉบับ <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <section className="clip-report-dialog__analysis" aria-labelledby="clip-report-analysis-heading">
        <div className="clip-report-dialog__analysis-head">
          <div><h3 id="clip-report-analysis-heading">สรุปจากบทวิเคราะห์คลิป</h3></div>
          {clip.analysis?.model && <small>{clip.analysis.model}</small>}
        </div>
        <p>ข้อความจากรายงาน AI ของรอบนี้เป็นข้อสังเกต ควรตรวจคลิปและข้อกล่าวอ้างก่อนนำไปใช้</p>
        <div className="clip-report-dialog__table-wrap" role="region" aria-label="ตารางบทวิเคราะห์ เลื่อนแนวนอนได้" tabIndex={0}>
          <table><thead><tr>{sections.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody><tr>{sections.map(([label, text]) => <td key={label}>{text || 'ไม่พบข้อมูลในรายงาน'}</td>)}</tr></tbody>
          </table>
        </div>
        <LazyViewer guess={clip.analysis?.lazy_viewer} length={clip.duration_seconds} />
        {!clip.analysis && <p role="status">รอบนี้ยังไม่มีรายงาน Gemini สำหรับคลิปนี้</p>}
      </section>
    </div>
  </dialog>;
}

/** What the round says at a glance; a total is only shown when every clip has that figure. */
function RoundSummary({ rows }: { rows: ClipRow<ReportClip>[] }) {
  const total = (value: (row: ClipRow<ReportClip>) => number | null) => rows.every((row) => value(row) != null) ? rows.reduce((sum, row) => sum + value(row)!, 0) : null;
  const views = total((row) => row.views), sales = total((row) => row.sales), revenue = total((row) => row.revenue);
  const seller = rows.find((row) => row.seller), watched = rows.find((row) => row.watched);
  const name = (row: ClipRow<ReportClip>) => <a href={`#clip-${row.clip.id}`}>คลิป {String(row.clip.clip_rank).padStart(2, '0')}</a>;
  return <div className="clip-report__glance">
    {(seller || watched) && <p className="clip-report__verdict">{seller ? <>{name(seller)} ขายเก่งที่สุดเมื่อเทียบกับคนดู <strong>{seller.rate!.toLocaleString('th-TH', { maximumFractionDigits: 1 })} ชิ้นต่อพันวิว</strong>
      {watched && (watched === seller ? <> และมีคนดูมากที่สุดด้วย</> : <> ส่วน {name(watched)} มีคนดูมากที่สุด {amount(watched.clip.views, 'วิว')}</>)}</>
      : <>{name(watched!)} มีคนดูมากที่สุด {amount(watched!.clip.views, 'วิว')}</>}</p>}
    <dl>{([['วิวรวม', views, ''], ['ขายรวม', sales, ' ชิ้น'], ['รายได้รวม', revenue, ' บาท'], ['ขายต่อพันวิว', views && sales != null ? sales * 1000 / views : null, ' ชิ้น']] as [string, number | null, string][]).filter(([, value]) => value != null).map(([label, value, unit]) =>
      <div key={label}><dt>{label}</dt><dd>{shortNumber(value)}<small>{unit}</small></dd></div>)}</dl>
  </div>;
}

/** Figures as numbers, with the clip that sells best per view and the most watched one marked when there is something to compare. */
function clipRows(clips: ReportClip[]): ClipRow<ReportClip>[] {
  const rows = clips.map((clip) => {
    const views = amountNumber(clip.views), sales = amountNumber(clip.sales);
    return { clip, views, sales, revenue: amountNumber(clip.revenue), rate: views && sales != null ? sales * 1000 / views : null };
  });
  const seller = rows.filter((row) => row.rate).length > 1 ? bestSeller(rows) : undefined;
  const watched = rows.filter((row) => row.views).length > 1 ? sortRows(rows, (row) => row.views, 'desc')[0] : undefined;
  return rows.map((row) => ({ ...row, seller: row === seller, watched: row === watched }));
}

export function ClipReportPage() {
  const [brands, setBrands] = useState<Brand[]>();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<BrandReport>();
  const [brandsError, setBrandsError] = useState('');
  const [reportError, setReportError] = useState('');
  const [activeClip, setActiveClip] = useState<ReportClip>();

  useEffect(() => {
    const controller = new AbortController();
    api<{ brands: Brand[] }>('clip-report/brands/', { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setBrands(result.brands);
    }).catch((failure) => { if (!controller.signal.aborted) setBrandsError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);

  // The team's main brands in their own order, then every other brand by name.
  const main = featuredBrands.map((name) => ({ name, brand: brands?.find((item) => item.name.toLocaleLowerCase() === name) }));
  const others = brands?.filter((brand) => featuredRank(brand.name) < 0) ?? [];
  const order = [...main.flatMap(({ brand }) => brand ?? []), ...others];
  const wanted = params.get('brand');
  const at = Math.max(0, order.findIndex((brand) => String(brand.id) === wanted));
  const selected = order[at] ? String(order[at].id) : '';
  const choose = (id: string) => { setActiveClip(undefined); setParams({ brand: id }, { replace: true, preventScrollReset: true }); };

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setData(undefined);
    setReportError('');
    api<BrandReport>(`clip-report/brands/${selected}/`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((failure) => { if (!controller.signal.aborted) setReportError(errorMessage(failure)); });
    return () => controller.abort();
  }, [selected]);

  const current = data && String(data.brand.id) === selected ? data : undefined;
  const rows = current ? clipRows(current.clips) : [];
  return <div className="home-wrap clip-report-page">
    <header className="clip-report__header">
      <div><h1>{order[at]?.name ?? 'Clip Report'}</h1>
        <p>Clip Report{current && <> · {current.run_date ? `รอบที่เสร็จล่าสุด ${formatDate(current.run_date)}` : 'ยังไม่มีรอบที่เสร็จแล้ว'}{!!current.clips.length && ` · ${current.clips.length} คลิปอันดับต้นจากต้นทาง`}</>}</p></div>
      <div className="clip-report__picker">
        <button type="button" disabled={!at} onClick={() => choose(String(order[at - 1].id))} aria-label="แบรนด์ก่อนหน้า"><ChevronLeft size={20} aria-hidden="true" /></button>
        <Select aria-label="เลือกแบรนด์" value={selected} disabled={!selected} onChange={(event) => choose(event.target.value)}>
          {!selected && <option value="">ยังไม่มีแบรนด์ให้เลือก</option>}
          {brands && <optgroup label="แบรนด์หลัก">{main.map(({ name, brand }) => <option key={name} value={brand ? String(brand.id) : name} disabled={!brand}>
            {brand?.name || `${name} · ยังไม่มีข้อมูล`}</option>)}</optgroup>}
          {!!others.length && <optgroup label="แบรนด์อื่น">{others.map((brand) => <option key={brand.id} value={String(brand.id)}>{brand.name}</option>)}</optgroup>}
        </Select>
        <button type="button" disabled={at >= order.length - 1} onClick={() => choose(String(order[at + 1].id))} aria-label="แบรนด์ถัดไป"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
    </header>
    {brandsError && <Alert>{brandsError}</Alert>}
    {!brands && !brandsError && <Loading label="กำลังโหลดรายชื่อแบรนด์" />}
    {brands && !selected && <p className="empty">ยังไม่มีแบรนด์ในคลัง</p>}
    {reportError && <Alert>{reportError}</Alert>}
    {selected && !current && !reportError && <Loading label="กำลังโหลดคลิปของแบรนด์" />}
    {current && (rows.length ? <>
      <RoundSummary rows={rows} />
      <section aria-labelledby="clip-report-table-heading">
        <h2 id="clip-report-table-heading">เปรียบเทียบคลิป</h2>
        <p className="clip-report__note">กดหัวตารางเพื่อเรียง กดคลิปเพื่ออ่านบทวิเคราะห์เต็ม ข้อความที่มีคำว่า AI เป็นการประเมิน ควรดูคลิปจริงก่อนนำไปใช้</p>
        <ClipTable key={selected} rows={rows} brand={current.brand.name} onOpen={setActiveClip} />
      </section>
      <section className="clip-report__details" aria-labelledby="clip-report-details-heading">
        <h2 id="clip-report-details-heading">เจาะรายละเอียดแต่ละคลิป</h2>
        <p className="clip-report__note">บทวิเคราะห์จากรายงาน Gemini ของรอบนี้</p>
        <ol>{rows.map((row) => {
          const { clip } = row;
          const summary = clipAnalysis(clip.analysis?.text || '').summary;
          return <li key={clip.id} id={`clip-${clip.id}`} className="clip-report__row">
            <button type="button" className="clip-report__row-cover" onClick={() => setActiveClip(clip)}
              aria-label={`ดูรายละเอียดคลิป ${clip.clip_rank} ${clip.title || 'คลิปไม่มีชื่อ'}`}>
              <ClipCover item={clip} className={`clip-report__cover clip-tint-${clip.clip_rank % 5}`} />
            </button>
            <div className="clip-report__row-content">
              <span className="clip-report__rank">คลิป {String(clip.clip_rank).padStart(2, '0')}<ClipMarks row={row} /></span>
              <h3>{clip.title || 'คลิปไม่มีชื่อ'}</h3>
              <p className="clip-report__muted">{clip.creator || 'ไม่ระบุครีเอเตอร์'} · โพสต์ {clip.published || 'ไม่ระบุ'}</p>
              <ClipMeta clip={clip} />
              <ClipNumbers clip={clip} />
              <div className="clip-report__summary"><strong>สรุปและธีมจาก AI</strong>
                <p>{summary || (clip.analysis ? 'ไม่พบส่วนสรุปในรูปแบบที่รองรับ' : 'รอบนี้ยังไม่มีบทวิเคราะห์คลิป')}</p></div>
              <button type="button" className="clip-report__link" onClick={() => setActiveClip(clip)}>
                ดูรายละเอียดคลิป <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
          </li>;
        })}</ol>
      </section>
    </> : <p className="clip-report__empty">ยังไม่มีคลิปอันดับ 1–5 ในรอบที่เสร็จแล้วของแบรนด์นี้</p>)}
    {activeClip && <ClipPopup key={activeClip.id} clip={activeClip} onClose={() => setActiveClip(undefined)} />}
  </div>;
}
