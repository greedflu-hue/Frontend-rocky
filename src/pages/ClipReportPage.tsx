import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, type LazyViewerGuess, type Observation } from '../api';
import { Alert } from '../components/Alert';
import { amount, watchedText } from '../lib/clipMetrics';
import { ClipMeta } from '../features/clips/ClipMeta';
import { ProductPanel } from '../features/clips/ProductPanel';
import { LazyViewer } from '../features/clips/LazyViewer';
import { ClipCover } from '../features/clips/ClipCover';
import { clipAnalysis } from '../features/clips/clipAnalysis';
import { VideoPanel } from '../features/clips/VideoPanel';
import { featuredBrands } from '../lib/featuredBrands';
import { errorMessage, formatDate } from '../lib/presentation';
import '../styles/clip-report.css';
import { Select } from '../components/Select';
import { Loading } from '../components/Loading';

type Brand = { id: number; name: string };
type ReportClip = Observation & { has_video: boolean; analysis: { text: string; model: string; lazy_viewer: LazyViewerGuess | null } | null };
type BrandReport = { brand: Brand; run_id: string | null; run_date: string | null; clips: ReportClip[] };

/** Report lines often start with their own list mark, which reads as noise inside a cell. */
const unmarked = (text: string) => text.replace(/^[ \t]*[·•*\-–][ \t]+/gm, '');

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
      <div><span className="eyebrow">CLIP {String(clip.clip_rank).padStart(2, '0')} · CLIP REPORT</span>
        <h2 id="clip-report-dialog-title">รายละเอียดคลิป</h2></div>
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
          <dl className="clip-report__metrics">
            <div><dt>ยอดวิว</dt><dd>{amount(clip.views, 'วิว')}</dd></div>
            <div><dt>ยอดขาย</dt><dd>{amount(clip.sales, 'ชิ้น')}</dd></div>
            <div><dt>รายได้</dt><dd>{amount(clip.revenue)}</dd></div>
          </dl>
          <ProductDetails clip={clip} />
          <Link className="clip-report__link" to={`/clips/${clip.clip_id}?report=run:${clip.run_id}`}>
            เปิดรายงานต้นฉบับ <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <section className="clip-report-dialog__analysis" aria-labelledby="clip-report-analysis-heading">
        <div className="clip-report-dialog__analysis-head">
          <div><span className="eyebrow">VIDEO ANALYSIS</span><h3 id="clip-report-analysis-heading">สรุปจากบทวิเคราะห์คลิป</h3></div>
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

export function ClipReportPage() {
  const [brands, setBrands] = useState<Brand[]>();
  const [selected, setSelected] = useState('');
  const [data, setData] = useState<BrandReport>();
  const [brandsError, setBrandsError] = useState('');
  const [reportError, setReportError] = useState('');
  const [activeClip, setActiveClip] = useState<ReportClip>();

  useEffect(() => {
    const controller = new AbortController();
    api<{ brands: Brand[] }>('clip-report/brands/', { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setBrands(result.brands);
      const first = featuredBrands.map((name) => result.brands.find((brand) => brand.name.toLocaleLowerCase() === name))
        .find((brand) => brand !== undefined);
      if (first) setSelected(String(first.id));
    }).catch((failure) => { if (!controller.signal.aborted) setBrandsError(errorMessage(failure)); });
    return () => controller.abort();
  }, []);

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
  // A column that would read "not assessed" on every row is left out.
  const hasWatch = !!current?.clips.some((clip) => clip.analysis?.lazy_viewer);
  return <div className="home-wrap clip-report-page">
    <header className="clip-report__header">
      <div><h1>Clip Report</h1>
        <p>สำรวจคลิปและบทวิเคราะห์ของ 10 แบรนด์หลักในที่เดียว</p></div>
      <div className="clip-report__picker">
        <label htmlFor="clip-report-brand">เลือกแบรนด์</label>
        <Select id="clip-report-brand" value={selected} disabled={!brands || !selected}
          onChange={(event) => { setActiveClip(undefined); setSelected(event.target.value); }}>
          {!selected && <option value="">ยังไม่มีแบรนด์ให้เลือก</option>}
          {brands && featuredBrands.map((name) => {
            const brand = brands.find((item) => item.name.toLocaleLowerCase() === name);
            return <option key={name} value={brand ? String(brand.id) : name} disabled={!brand}>
              {brand?.name || `${name} · ยังไม่มีข้อมูล`}
            </option>;
          })}
        </Select>
      </div>
    </header>
    {brandsError && <Alert>{brandsError}</Alert>}
    {!brands && !brandsError && <Loading label="กำลังโหลดรายชื่อแบรนด์" />}
    {brands && !selected && <p className="empty">ยังไม่พบแบรนด์หลักในคลัง</p>}
    {reportError && <Alert>{reportError}</Alert>}
    {selected && !current && !reportError && <Loading label="กำลังโหลดคลิปของแบรนด์" />}
    {current && <>
      <section className="clip-report__overview" aria-labelledby="clip-report-overview-heading">
        <div className="clip-report__section-head">
          <div>
            <h2 id="clip-report-overview-heading">คลิปของ {current.brand.name}</h2>
            <p>{current.run_date ? `รอบที่เสร็จล่าสุด ${formatDate(current.run_date)}` : 'ยังไม่มีรอบที่เสร็จแล้ว'}
              {' · '}อันดับ 1–5 จากต้นทาง</p></div>
          <span className="clip-report__count">{current.clips.length} / 5 คลิป</span>
        </div>
        {current.clips.length ? <>
        <div className="clip-report__comparison">
          <div className="clip-report__comparison-heading">
            <h3>เปรียบเทียบคลิป</h3>
            <p>{hasWatch ? 'เวลาดู Hook' : 'Hook'} และจุดเด่นเป็นการประเมินของ AI ควรดูคลิปจริงก่อนนำไปใช้</p>
            <p className="clip-report__scroll-hint">เลื่อนตารางซ้าย–ขวาเพื่อดูข้อมูลเพิ่มเติม</p>
          </div>
          <div className="clip-report__comparison-scroll" role="region"
            aria-label="ตารางเปรียบเทียบคลิป เลื่อนแนวนอนได้" tabIndex={0}>
            <table data-watch={hasWatch}>
              <caption className="sr-only">เปรียบเทียบคลิปของ {current.brand.name} จากรอบล่าสุด</caption>
              <colgroup><col className="clip-report__comparison-name" /><col className="clip-report__comparison-metric" />
                <col className="clip-report__comparison-metric" /><col className="clip-report__comparison-metric" />
                {hasWatch && <col className="clip-report__comparison-watch" />}<col className="clip-report__comparison-analysis" /><col className="clip-report__comparison-analysis" /></colgroup>
              <thead><tr><th scope="col">คลิป</th><th scope="col">ยอดวิว</th><th scope="col">ยอดขาย (ชิ้น)</th>
                <th scope="col">รายได้ (บาท)</th>{hasWatch && <th scope="col">เวลาดูต่อคลิป · AI</th>}<th scope="col">Hook ต้นคลิป · AI</th><th scope="col">จุดเด่น · AI</th></tr></thead>
              <tbody>{current.clips.map((clip) => {
                const analysis = clipAnalysis(clip.analysis?.text || '');
                const guess = clip.analysis?.lazy_viewer;
                const missing = clip.analysis ? 'ไม่พบส่วนนี้ในรายงาน' : 'ยังไม่มีบทวิเคราะห์';
                return <tr key={clip.id}>
                  <th scope="row"><button type="button" className="clip-report__comparison-clip"
                    onClick={() => setActiveClip(clip)}>
                    <ClipCover item={clip} className="clip-report__cover clip-report__thumb" />
                    <span className="clip-report__comparison-about">
                      <span className="clip-report__comparison-rank">CLIP {String(clip.clip_rank).padStart(2, '0')}</span>
                      <strong>{clip.title || 'คลิปไม่มีชื่อ'}</strong>
                      <ClipMeta clip={clip} />
                      <small>ดูรายละเอียด ↗</small>
                    </span>
                  </button></th>
                  <td>{amount(clip.views, 'วิว')}</td><td>{amount(clip.sales, 'ชิ้น')}</td><td>{amount(clip.revenue)}</td>
                  {hasWatch && <td>{guess ? <><strong>{watchedText(guess.seconds, clip.duration_seconds)}</strong>
                    <div className="clip-report__comparison-text">{guess.reason}</div>
                    <span className="clip-meta">อยากซื้อ {guess.buy}/10</span></> : <div className="clip-report__comparison-text">ยังไม่มีการประเมิน</div>}</td>}
                  <td><div className="clip-report__comparison-text">{unmarked(analysis.hook) || missing}</div></td>
                  <td><div className="clip-report__comparison-text">{unmarked(analysis.highlights) || missing}</div></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <p className="clip-report__comparison-note">กดที่คลิปเพื่ออ่านบทวิเคราะห์เต็ม</p>
        </div>
</> : <p className="clip-report__empty">ยังไม่มีคลิปอันดับ 1–5 ในรอบที่เสร็จแล้วของแบรนด์นี้</p>}
      </section>
      {!!current.clips.length && <section className="clip-report__details" aria-labelledby="clip-report-details-heading">
        <div className="clip-report__section-head"><div>
          <h2 id="clip-report-details-heading">เจาะรายละเอียดแต่ละคลิป</h2>
          <p>บทวิเคราะห์จากรายงาน Gemini ของรอบนี้</p></div></div>
        <ol>{current.clips.map((clip) => {
          const summary = clipAnalysis(clip.analysis?.text || '').summary;
          return <li key={clip.id} className="clip-report__row">
            <div className="clip-report__row-content">
              <span className="clip-report__row-number">CLIP {String(clip.clip_rank).padStart(2, '0')}</span>
              <h3>{clip.title || 'คลิปไม่มีชื่อ'}</h3>
              <p className="clip-report__muted">{clip.creator || 'ไม่ระบุครีเอเตอร์'} · โพสต์ {clip.published || 'ไม่ระบุ'}</p>
              <ClipMeta clip={clip} />
              <dl className="clip-report__metrics">
                <div><dt>ยอดวิว</dt><dd>{amount(clip.views, 'วิว')}</dd></div>
                <div><dt>ยอดขาย</dt><dd>{amount(clip.sales, 'ชิ้น')}</dd></div>
                <div><dt>รายได้</dt><dd>{amount(clip.revenue)}</dd></div>
              </dl>
              <div className="clip-report__summary"><strong>สรุปและธีมจาก AI</strong>
                <p>{summary || (clip.analysis ? 'ไม่พบส่วนสรุปในรูปแบบที่รองรับ' : 'รอบนี้ยังไม่มีบทวิเคราะห์คลิป')}</p></div>
              <button type="button" className="clip-report__link" onClick={() => setActiveClip(clip)}>
                ดูรายละเอียดคลิป <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
            <button type="button" className="clip-report__row-cover" onClick={() => setActiveClip(clip)}
              aria-label={`ดูรายละเอียดคลิป ${clip.clip_rank} ${clip.title || 'คลิปไม่มีชื่อ'}`}>
              <ClipCover item={clip} className="clip-report__cover" />
            </button>
          </li>;
        })}</ol>
      </section>}
    </>}
    {activeClip && <ClipPopup key={activeClip.id} clip={activeClip} onClose={() => setActiveClip(undefined)} />}
  </div>;
}
