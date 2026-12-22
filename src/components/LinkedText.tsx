/** Text with its links clickable; only http(s) addresses become links. */
export function LinkedText({ text }: { text: string }) {
  return <>{text.split(/(https?:\/\/\S+)/).map((piece, index) => index % 2
    ? <a key={index} href={piece} target="_blank" rel="noreferrer noopener">{piece}</a> : piece)}</>;
}
