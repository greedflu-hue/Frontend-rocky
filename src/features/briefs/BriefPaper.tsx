import { createPortal } from 'react-dom';
import { LinkedText } from '../../components/LinkedText';
import { formatDate } from '../../lib/presentation';
import { fieldLabel, forKol, type BriefData } from './brief';
import '../../styles/paper.css';

/** What the KOL looks for first, so it stands in the box on top. */
const glance = ['draft_due', 'post_at', 'platforms', 'clip_length'].map(fieldLabel);
/** Text of up to about four lines stays on one page; longer text may run on, or it would leave a gap behind. */
const shortText = 240;
const hook = fieldLabel('scene_1_hook');
const isScene = (part?: { title: string }) => !!part?.title.startsWith('Scene ');

/** What the browser prints or saves as a PDF in place of the page: the brief for the KOL, so without what we pay. Never seen on screen. */
export function BriefPaper({ title, kol, data }: { title: string; kol: string; data: BriefData }) {
  const parts = forKol(data), first = parts.flatMap(({ lines }) => lines.filter(([label]) => glance.includes(label)));
  const rest = parts.map((part) => ({ ...part, lines: part.lines.filter(([label]) => !glance.includes(label)) })).filter(({ lines }) => lines.length);
  return createPortal(<article className="paper" lang="th">
    <div className="paper__head"><span aria-hidden="true"><i>SHU</i><i>GAR</i></span><b>ShugarVibe</b><p>บรีฟ KOL<br />{formatDate(new Date().toISOString())}</p></div>
    <header><h1>{title}</h1><p>KOL {kol}</p></header>
    {!!first.length && <dl className="paper__glance">{first.map(([label, text]) => <div key={label}><dt>{label}</dt><dd>{text}</dd></div>)}</dl>}
    {rest.map((part, index) => { const scene = isScene(part); return <section key={part.title} data-scene={scene || undefined}>
      {scene ? <>{!isScene(rest[index - 1]) && <h2>Story Board</h2>}<h3>{part.title}</h3></> : <h2>{part.title}</h2>}
      <dl className="paper__lines">{part.lines.map(([label, text]) => <div key={label} data-short={text.length < shortText || undefined} data-hook={label === hook || undefined}><dt>{label}</dt><dd><LinkedText text={text} /></dd></div>)}</dl></section>; })}
  </article>, document.body);
}
