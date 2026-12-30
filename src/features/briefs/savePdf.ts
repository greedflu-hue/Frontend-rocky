import { pdfName, type BriefData, type BriefImage } from './brief';

/** Makes the PDF and hands it to the browser as a download. */
export async function savePdf(title: string, kol: string, data: BriefData, images: BriefImage[], src: (image: BriefImage) => string) {
  const { briefPdf } = await import('./briefPdf'); // half a megabyte, so only for who asks for the file
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await briefPdf(title, kol, data, images, src));
  link.download = `${pdfName(String(data.campaign ?? ''), kol)}.pdf`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000); // a phone may still be reading it
}
