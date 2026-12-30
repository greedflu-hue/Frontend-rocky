/** The parts of the PDF packages the brief uses; they come without types. */
declare module 'fontkit' {
  export type Font = { hasGlyphForCodePoint(code: number): boolean };
  export function create(file: Uint8Array): Font;
}
declare module 'pdfkit' {
  export default class PDFDocument {
    constructor(options: object);
    registerFont(name: string, font: import('fontkit').Font): this;
    font(name: string): this;
    fontSize(size: number): this;
    widthOfString(text: string): number;
    text(text: string, x: number, y: number, options: object): this;
    markContent(tag: string, options: { actual: string }): this;
    endMarkedContent(): this;
    image(source: string | { width: number; height: number }, x: number, y: number, options: object): this;
    openImage(file: ArrayBuffer): { width: number; height: number };
    link(x: number, y: number, width: number, height: number, url: string): this;
    rect(x: number, y: number, width: number, height: number): this;
    roundedRect(x: number, y: number, width: number, height: number, radius: number): this;
    fill(color: string): this;
    fillColor(color: string): this;
    addPage(): this;
    switchToPage(index: number): this;
    bufferedPageRange(): { count: number };
    end(): void;
  }
}
declare module 'pdfkit/output' { export function toBlob(document: import('pdfkit').default): Promise<Blob>; }
