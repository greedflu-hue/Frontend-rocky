const words = new Intl.Segmenter('th', { granularity: 'word' });
export const letters = new Intl.Segmenter('th', { granularity: 'grapheme' });
const thaiEnd = /\p{Script=Thai}$/u, thaiStart = /^\p{Script=Thai}/u;
const neverFirst = /^[\s\p{Pe}\p{Pf}\p{Pd}!?,.:;%/…"'ๆฯ]/u, neverLast = /[\p{Ps}\p{Pi}#@"']$/u;

/** What must stay on one line: Thai has no spaces, so a line may also end between two of its words. */
export function unbroken(text: string): string[] {
  const parts: string[] = [];
  for (const { segment } of words.segment(text)) {
    const before = parts.at(-1);
    if (before === undefined || !neverFirst.test(segment) && (/\s$/.test(before) || (thaiEnd.test(before) || thaiStart.test(segment)) && !neverLast.test(before))) parts.push(segment);
    else parts[parts.length - 1] += segment;
  }
  return parts;
}

/** Breaks a text into lines of at most `width`, each with its place in the text; what is too long for a line is cut anywhere. */
export function fitLines(text: string, width: number, measure: (text: string) => number): { text: string; from: number }[] {
  const lines: { text: string; from: number }[] = [];
  let from = 0;
  for (const paragraph of text.split('\n')) {
    let line = '';
    const end = () => { lines.push({ text: line.trimEnd(), from }); from += line.length; line = ''; };
    for (const part of unbroken(paragraph).flatMap((part) => measure(part.trimEnd()) > width ? [...letters.segment(part)].map(({ segment }) => segment) : part)) {
      if (line && measure((line + part).trimEnd()) > width) end();
      line += part;
    }
    end();
    from += 1; // the line break itself
  }
  return lines;
}
