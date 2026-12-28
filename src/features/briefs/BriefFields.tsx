import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { platformList } from '../content/content';
import { parts, type BriefData } from './brief';

export type FieldSpec = (typeof parts)[number]['groups'][number]['fields'][number];

/** One input of the brief. `must` says why it still has to be filled in. */
export function Field({ field, data, marked, must, problem, onEdit, children }: {
  field: FieldSpec; data: BriefData; marked: boolean; must: string; problem?: string; onEdit: (value: string | string[]) => void; children?: ReactNode;
}) {
  const id = `brief-${field.key}`;
  const value = data[field.key];
  const text = typeof value === 'string' ? value : '';
  const chosen = Array.isArray(value) ? value : [];
  const label = <>{field.label}{must && <small className="brief-must">{must}</small>}</>;
  const why = problem && <p id={`${id}-problem`} role="alert" className="content-error">{problem}</p>;
  const wide = !!field.rows || !!field.suggestions || undefined;
  if (field.type === 'platforms') return <div className="brief-cell" data-wide><fieldset className="sv-form__field content-platforms" data-marked={marked || undefined}><legend>{label}</legend>
    {platformList.map((name) => <label key={name}><input type="checkbox" checked={chosen.includes(name)}
      onChange={(event) => onEdit(platformList.filter((entry) => entry === name ? event.target.checked : chosen.includes(entry)))} />{name}</label>)}{why}</fieldset>{children}</div>;
  return <div className="brief-cell" data-wide={wide}><div className="sv-form__field" data-marked={marked || undefined}><label htmlFor={id}>{label}</label>
    {field.rows ? <textarea id={id} className="textarea" rows={field.rows} maxLength={field.max} placeholder={field.hint} value={text} onChange={(event) => onEdit(event.target.value)} />
      : <input id={id} className="input" aria-invalid={!!problem} aria-describedby={problem ? `${id}-problem` : undefined} type={field.type === 'moment' ? 'datetime-local' : 'text'} inputMode={field.key === 'kol_url' ? 'url' : undefined} maxLength={field.max} placeholder={field.hint} value={text}
        onChange={(event) => onEdit(event.target.value)} />}
    {why}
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
