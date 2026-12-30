import { create } from 'fontkit';
import PDFDocument from 'pdfkit';
import { toBlob } from 'pdfkit/output';
import { formatDate } from '../../lib/presentation';
import { fitLines, letters } from '../../lib/thaiLines';
import { smallJpeg } from '../../lib/smallJpeg';
import { fieldLabel, imageLabel, isScene, kolPaper, type BriefData, type BriefImage, type KolPart } from './brief';

const mm = 72 / 25.4;
const page = { left: 16 * mm, top: 14 * mm, bottom: 842 - 17 * mm, width: 595 - 32 * mm };
const red = '#c22127', deepRed = '#921a1f', ink = '#24141a', grey = '#705a60', hairline = '#eddcdb', pink = '#fdf0ef';
/** The site's own fonts as WOFF with one weight each: fontkit 3.1 cannot embed the letters built from two shapes (é) out of the page's WOFF2 files. */
const fontFiles = {
  latin: 'montserrat/v31/JTUHjIg1_i6t8kCHKm4532VJOt5-QNFgpCtr6Hw5aXw', latinBold: 'montserrat/v31/JTUHjIg1_i6t8kCHKm4532VJOt5-QNFgpCuM73w5aXw',
  thai: 'ibmplexsansthailooped/v12/tss_AoJJRAhL3BTrK3r2xxbFhvKfyBB6l7hHT30L9AGKpw', thaiBold: 'ibmplexsansthailooped/v12/tss6AoJJRAhL3BTrK3r2xxbFhvKfyBB6l7hHT30L_K6vtEqJHw',
  mark: 'marcellus/v14/wEO_EBrOk8hQLDvIAF81VvoM',
};
/** As on the site (sv-shell.css): Thai a little larger, to look as large as the Latin letters beside it. */
const thaiSize = 1.06;

type Style = { size: number; leading: number; color: string; bold?: boolean };
const body: Style = { size: 10, leading: 1.6, color: ink }, label: Style = { ...body, color: grey };
/** Something with a height that is drawn at a place on the page; `parts` is how it splits when it is longer than a page. */
type Box = { gap?: number; height: number; draw: (y: number) => void; parts?: Box[] };
const stack = (parts: Box[]): Box => ({ gap: parts[0].gap, parts, height: parts.reduce((sum, part, index) => sum + part.height + (index ? part.gap ?? 0 : 0), 0),
  draw: (y) => parts.forEach((part, index) => { if (index) y += part.gap ?? 0; part.draw(y); y += part.height; }) });

const hook = fieldLabel('scene_1_hook');
/** A link as a PDF holds it, in plain letters; undefined when it is no address. */
const address = (link: string) => { try { return new URL(link).href; } catch { return undefined; } };
const clean = (text: string) => text.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u200b\u2060\ufeff]/g, '');

/** The brief for the KOL as an A4 file, so without what we pay. Thai text can be selected and links can be clicked. */
export async function briefPdf(title: string, kol: string, data: BriefData, images: BriefImage[], src: (image: BriefImage) => string): Promise<Blob> {
  const files = new Map(await Promise.all(images.map(async (image) => {
    // Not what the page has kept: storage may not have marked that copy as readable from here.
    const answer = await fetch(src(image), { cache: 'no-store' });
    if (!answer.ok) throw new Error(`Image ${image.id}: ${answer.status}`);
    return [image.id, await (await smallJpeg(await answer.blob(), 900)).arrayBuffer()] as const; // 300 dots per inch and more at the size it is shown
  })));
  const fonts = Object.fromEntries(await Promise.all(Object.entries(fontFiles).map(async ([name, file]) => {
    const answer = await fetch(`https://fonts.gstatic.com/s/${file}.woff`);
    if (!answer.ok) throw new Error(`Font ${name}: ${answer.status}`);
    return [name, create(new Uint8Array(await answer.arrayBuffer()))] as const;
  })));
  const doc = new PDFDocument({ size: 'A4', margin: 0, font: null, bufferPages: true, lang: 'th', displayTitle: true, info: { Title: `บรีฟ ${title}`, Author: 'ShugarVibe' } });
  for (const [name, font] of Object.entries(fonts)) doc.registerFont(name, font);

  /** Text cut where the font changes. What neither font has, such as an emoji or Korean, gets no font and is drawn by the browser. */
  function runs(text: string, bold = false) {
    const found: { text: string; font?: 'latin' | 'thai' }[] = [];
    for (const { segment } of letters.segment(text)) {
      const font = (['latin', 'thai'] as const).find((name) => [...segment].every((letter) => fonts[bold ? `${name}Bold` : name].hasGlyphForCodePoint(letter.codePointAt(0)!)));
      const last = found.at(-1);
      if (last && last.font === font) last.text += segment; else found.push({ text: segment, font });
    }
    return found;
  }
  const use = (font: 'latin' | 'thai', { size, bold }: Style) => doc.font(bold ? `${font}Bold` : font).fontSize(font === 'thai' ? size * thaiSize : size);
  function picture(text: string, { size, bold, color }: Style) {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, font = `${bold ? 700 : 400} ${size * 4}px sans-serif`;
    pen.font = font;
    canvas.width = Math.max(1, Math.ceil(pen.measureText(text).width)); canvas.height = Math.ceil(size * 6);
    pen.font = font; pen.fillStyle = color; pen.fillText(text, 0, size * 4.6);
    return { source: () => canvas.toDataURL('image/png'), width: canvas.width / 4, rise: size * 1.15 };
  }
  const widthOf = (text: string, style: Style) => runs(text, style.bold).reduce((sum, run) => sum + (run.font ? use(run.font, style).widthOfString(run.text) : picture(run.text, style).width), 0);
  function write(text: string, x: number, baseline: number, style: Style) {
    doc.markContent('Span', { actual: text }); // or a viewer guesses the order of the Thai marks when someone copies the text
    for (const run of runs(text, style.bold)) {
      if (run.font) {
        const width = use(run.font, style).widthOfString(run.text);
        doc.fillColor(style.color).text(run.text, x, baseline, { lineBreak: false, baseline: 'alphabetic' });
        x += width;
      } else {
        const { source, width, rise } = picture(run.text, style);
        doc.image(source(), x, baseline - rise, { width });
        x += width;
      }
    }
    doc.endMarkedContent();
  }

  /** A text of its own width, one box per line. */
  function paragraph(raw: string, x: number, width: number, style: Style): Box[] {
    const text = clean(raw), height = style.size * style.leading, links = [...text.matchAll(/https?:\/\/\S+/g)];
    return fitLines(text, width, (part) => widthOf(part, style)).map((line) => ({ height, draw: (y) => {
      write(line.text, x, y + height / 2 + style.size * .36, style);
      for (const { 0: link, index } of links) {
        const from = Math.max(index, line.from) - line.from, to = Math.min(index + link.length, line.from + line.text.length) - line.from;
        const target = address(link);
        if (from < to && target) doc.link(x + widthOf(line.text.slice(0, from), style), y, widthOf(line.text.slice(from, to), style), height, target);
      }
    } }));
  }
  const text = (...args: Parameters<typeof paragraph>) => stack(paragraph(...args));
  const padded = (inner: Box, above: number, below = above, behind?: (y: number, height: number) => void): Box => {
    const height = inner.height + above + below;
    return { height, draw: (y) => { behind?.(y, height); inner.draw(y + above); } };
  };
  const beside = (...boxes: Box[]): Box => ({ height: Math.max(...boxes.map((box) => box.height)), draw: (y) => boxes.forEach((box) => box.draw(y)) });

  const side = 47 * mm;
  /** The pictures of a product or scene, whole and side by side. */
  function shots(own: KolPart['images'], line: boolean): Box[] {
    if (!own.length) return [];
    const gap = 3 * mm, cell = (page.width - side - 2 * gap) / 3;
    const drawn = own.map((image) => { const file = doc.openImage(files.get(image.id)!), scale = Math.min(cell / file.width, 62 * mm / file.height); return { file, width: file.width * scale, height: file.height * scale }; });
    const pictures: Box = { height: Math.max(...drawn.map(({ height }) => height)), draw: (y) => { let x = page.left + side; for (const { file, width } of drawn) { doc.image(file, x, y, { width }); x += width + gap; } } };
    return [padded(beside(text(imageLabel(own[0].slot), page.left, 42 * mm, label), pictures), 2 * mm, 1.6 * mm, (y) => { if (line) doc.rect(page.left, y, page.width, .5).fill(hairline); })];
  }
  /** A label with its text. Up to six lines stay together; a longer text may run on, or it would leave a gap behind. */
  function row([name, value]: [string, string], line: boolean): Box[] {
    const lines = paragraph(value, page.left + side, page.width - side, name === hook ? { ...body, bold: true } : body);
    const groups: Box[][] = [];
    if (lines.length <= 6) groups.push(lines);
    else for (let at = 0; at < lines.length; at += 2) if (lines.length - at === 1) groups.at(-1)!.push(lines[at]); else groups.push(lines.slice(at, at + 2));
    return groups.map((group, index) => padded(index ? stack(group) : beside(text(name, page.left, 42 * mm, label), stack(group)), index ? 0 : 1.6 * mm, index < groups.length - 1 ? 0 : 1.6 * mm,
      (y) => { if (line && !index) doc.rect(page.left, y, page.width, .5).fill(hairline); }));
  }
  const heading = (name: string): Box => ({ ...padded(text(name, page.left, page.width, { size: 13, leading: 1.4, color: deepRed, bold: true }), 0, 2 * mm), gap: 7 * mm });
  const sceneBar = (name: string): Box => ({ ...padded(text(name, page.left + 3 * mm, page.width - 6 * mm, { size: 10.5, leading: 1.6, color: ink, bold: true }), 1.2 * mm, 1.2 * mm,
    (y, height) => doc.roundedRect(page.left, y, page.width, height, 1.5 * mm).fill(pink)), gap: 4 * mm });

  const { first, rest } = kolPaper(data, images);
  const small: Style = { size: 8.5, leading: 1.5, color: grey }, now = formatDate(new Date().toISOString());
  const boxes: Box[] = [
    { height: 14 * mm + 1.5, draw: (y) => {
      doc.roundedRect(page.left, y, 10 * mm, 10 * mm, 2 * mm).fill(red);
      doc.font('mark').fontSize(7);
      for (const [index, word] of ['SHU', 'GAR'].entries()) doc.fillColor('#fff').text(word, page.left + (10 * mm - doc.widthOfString(word)) / 2, y + 12.6 + index * 8, { lineBreak: false, baseline: 'alphabetic' });
      write('ShugarVibe', page.left + 13 * mm, y + 18, { size: 11, leading: 1, color: ink, bold: true });
      for (const [index, line] of ['บรีฟ KOL', now].entries()) write(line, page.left + page.width - widthOf(line, small), y + 11 + index * 13, small);
      doc.rect(page.left, y + 14 * mm, page.width, 1.5).fill(red);
    } },
    { ...text(title, page.left, page.width, { size: 21, leading: 1.5, color: ink, bold: true }), gap: 7 * mm },
    { ...text(`KOL ${kol}`, page.left, page.width, label), gap: 1 * mm },
  ];
  if (first.length) {
    const cell = (page.width - 18 * mm) / 2, cells = first.map(([name, value], index) => { const x = page.left + 5 * mm + (index % 2) * (cell + 8 * mm);
      return stack([text(name, x, cell, { ...small, color: deepRed }), text(value, x, cell, { size: 12, leading: 1.6, color: ink, bold: true })]); });
    const pairs = cells.flatMap((box, index) => index % 2 ? [] : [{ ...beside(box, ...cells.slice(index + 1, index + 2)), gap: 3 * mm }]);
    boxes.push({ ...padded(stack(pairs), 4 * mm, 4 * mm, (y, height) => doc.roundedRect(page.left, y, page.width, height, 3 * mm).fill(pink)), gap: 5 * mm });
  }
  rest.forEach((part, index) => {
    const scene = isScene(part), [top, ...others] = [...part.lines.flatMap((line, at) => row(line, !scene || at > 0)), ...shots(part.images, !scene || part.lines.length > 0)];
    const above = !scene ? [heading(part.title)] : isScene(rest[index - 1]) ? [sceneBar(part.title)] : [heading('Story Board'), { ...sceneBar(part.title), gap: 0 }];
    const start = stack([...above, top]); // a heading never stands alone at the foot of a page
    if (scene) boxes.push(stack([start, ...others])); else boxes.push(start, ...others);
  });

  let y = page.top;
  function place(box: Box) {
    const gap = y > page.top ? box.gap ?? 0 : 0;
    if (y + gap + box.height > page.bottom) {
      if (box.parts && box.height > page.bottom - page.top) return box.parts.forEach(place);
      if (y > page.top) { doc.addPage(); y = page.top; return place(box); }
    }
    box.draw(y + gap); y += gap + box.height;
  }
  boxes.forEach(place);
  const { count } = doc.bufferedPageRange(), foot: Style = { size: 8, leading: 1, color: grey };
  for (let index = 0; index < count; index++) {
    doc.switchToPage(index);
    write('ShugarVibe', page.left, 842 - 9 * mm, foot);
    write(`${index + 1} / ${count}`, page.left + page.width - widthOf(`${index + 1} / ${count}`, foot), 842 - 9 * mm, foot);
  }
  const file = toBlob(doc);
  doc.end();
  return file;
}
