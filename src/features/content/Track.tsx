import { steps, stepsDone, type ContentItem } from './content';

export function Track({ item }: { item: ContentItem }) {
  const done = stepsDone(item);
  const label = `ผ่านแล้ว ${done} จาก ${steps.length} ขั้น${done ? `: ${steps[done - 1]}` : ''}`;
  return <span className="content-track" role="img" aria-label={label} title={label}>
    {steps.map((step, index) => <i key={step} data-on={index < done || undefined} />)}
  </span>;
}
