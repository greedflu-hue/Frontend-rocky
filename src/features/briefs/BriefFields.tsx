import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { platformList } from '../content/content';
import { isFilled, momentLabel, parts, type BriefData } from './brief';

export type FieldSpec = (typeof parts)[number]['groups'][number]['fields'][number];

export const valueLabel = (field: FieldSpec, value: string | string[] | undefined) => !isFilled(value) ? 'เว้นว่าง'
  : Array.isArray(value) ? value.join(' · ') : field.type === 'moment' ? momentLabel(value!) : value!;

/** What the KOL wants changed, old value first. */
export function Proposed({ data, proposal, keys }: { data: BriefData; proposal: BriefData; keys: string[] }) {
  return <dl className="brief-proposed">{parts.flatMap((part) => part.groups.flatMap((group) => group.fields.filter((field) => keys.includes(field.key))
    .map((field) => <div key={field.key}><dt>{group.title} · {field.label}</dt>
      <dd>{isFilled(data[field.key]) && <del>{valueLabel(field, data[field.key])}</del>}<ins>{valueLabel(field, proposal[field.key])}</ins></dd></div>)))}</dl>;
}

/** One input of the brief. `must` marks what is still needed before sending. */
export function Field({ field, data, marked, must, onEdit, children }: {
  field: FieldSpec; data: BriefData; marked: boolean; must: boolean; onEdit: (value: string | string[]) => void; children?: ReactNode;
}) {
  const id = `brief-${field.key}`;
  const value = data[field.key];
  const text = typeof value === 'string' ? value : '';
  const chosen = Array.isArray(value) ? value : [];
  const label = <>{field.label}{must && <small className="brief-must">ต้องมี</small>}</>;
  const wide = !!field.rows || !!field.suggestions || undefined;
  if (field.type === 'platforms') return <div className="brief-cell" data-wide><fieldset className="sv-form__field content-platforms" data-marked={marked || undefined}><legend>{label}</legend>
    {platformList.map((name) => <label key={name}><input type="checkbox" checked={chosen.includes(name)}
      onChange={(event) => onEdit(platformList.filter((entry) => entry === name ? event.target.checked : chosen.includes(entry)))} />{name}</label>)}</fieldset>{children}</div>;
  return <div className="brief-cell" data-wide={wide}><div className="sv-form__field" data-marked={marked || undefined}><label htmlFor={id}>{label}</label>
    {field.rows ? <textarea id={id} className="textarea" rows={field.rows} maxLength={field.max} placeholder={field.hint} value={text} onChange={(event) => onEdit(event.target.value)} />
      : <input id={id} className="input" type={field.type === 'moment' ? 'datetime-local' : 'text'} maxLength={field.max} placeholder={field.hint} value={text}
        onChange={(event) => onEdit(event.target.value)} />}
    {field.suggestions && <div className="brief-suggest" role="group" aria-label={`ตัวเลือก${field.label}`}>{field.suggestions.map((word) => {
      const words = text.split(' / ').filter(Boolean), on = words.includes(word);
      return <button key={word} type="button" className="btn" aria-pressed={on} onClick={() => onEdit((on ? words.filter((entry) => entry !== word) : [...words, word]).join(' / '))}>{word}</button>;
    })}</div>}
  </div>{children}</div>;
}

/** A group that is seldom needed: it opens by itself once it holds something, and never closes under someone typing. */
export function Fold({ title, note, open, children }: { title: string; note: string; open: boolean; children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (open && details.current) details.current.open = true; }, [open]);
  return <details ref={details} className="brief-fold"><summary><h3>{title}</h3><small>{note}</small><ChevronDown size={20} aria-hidden="true" /></summary><div className="brief-fields">{children}</div></details>;
}
