/** How much of a length-limited text box is used. */
export function CharCount({ value, max }: { value: string; max: number }) {
  return <small className="justify-self-end text-sm font-normal text-muted">{value.length.toLocaleString('th-TH')} / {max.toLocaleString('th-TH')}</small>;
}
