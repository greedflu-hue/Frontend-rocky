export type BrandProduct = { id: number; category: string; name: string; price: string; info: string; selling: string; problem: string; benefit: string; proof: string; link: string; source: string };
export type BrandProfile = {
  id: number; name: string; data: Record<string, string>; products: BrandProduct[]; updated_at: string; updated_by: string | null;
};
export type FieldSpec = { key: string; label: string; max: number; rows?: number; hint?: string };

/** The keys and limits match brand_profiles.py. */
export const contextFields: FieldSpec[] = [
  { key: 'about', label: 'แบรนด์นี้คือใคร', max: 3000, rows: 3 },
  { key: 'highlights', label: 'ไลน์สินค้าและจุดเด่น', max: 3000, rows: 6 },
  { key: 'audience', label: 'กลุ่มลูกค้า', max: 1000, rows: 2 },
  { key: 'tone', label: 'น้ำเสียงและสไตล์', max: 1000, rows: 2 },
  { key: 'avoid', label: 'สิ่งที่ต้องระวัง', max: 2000, rows: 3 },
  { key: 'links', label: 'ช่องทางของแบรนด์', max: 2000, rows: 5, hint: 'บรรทัดละ 1 ลิงก์' },
];
export const productFields: FieldSpec[] = [
  { key: 'name', label: 'ชื่อสินค้า', max: 200 }, { key: 'category', label: 'หมวด', max: 100, hint: 'เช่น ลิป, กันแดด' },
  { key: 'price', label: 'ราคาในไทย', max: 50, hint: '590 บาท (ลดเหลือ 415)' }, { key: 'info', label: 'ข้อมูลสินค้า', max: 2000, rows: 3 },
  { key: 'selling', label: 'จุดขาย', max: 2000, rows: 3, hint: 'บรรทัดละ 1 ข้อ' },
  { key: 'problem', label: 'ปัญหาของลูกค้า', max: 300, rows: 2, hint: 'ใส่แล้วสินค้านี้จะขึ้นเป็นสินค้าเด่นบนหน้าแบรนด์' },
  { key: 'benefit', label: 'สินค้าช่วยอย่างไร', max: 500, rows: 2 }, { key: 'proof', label: 'ที่มาของจุดขาย', max: 200, hint: 'เช่น เว็บของแบรนด์' },
  { key: 'link', label: 'ลิงก์สินค้า', max: 500 },
  { key: 'source', label: 'ที่มาของข้อมูล', max: 200, hint: 'เช่น ราคาจาก Watsons 22 ธ.ค. 2569' },
];

/** Our own shop among the brands we promote, matched by name; it leads the list. */
export const isOwnBrand = (brand: { name: string }) => brand.name.trim().toLowerCase() === 'shugar';
export const ownFirst = <T extends { name: string }>(brands: T[]): T[] => [...brands].sort((a, b) => Number(isOwnBrand(b)) - Number(isOwnBrand(a)));

/** The products matching the search, under their category, largest category first; ones with a Thai price lead each. */
export function groupProducts(products: BrandProduct[], search: string): [string, BrandProduct[]][] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = new Map<string, BrandProduct[]>();
  for (const product of products) {
    const text = `${product.name} ${product.category} ${product.info}`.toLowerCase();
    if (words.every((word) => text.includes(word))) groups.set(product.category, [...groups.get(product.category) ?? [], product]);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length).map(([category, list]) => [category || 'อื่นๆ', list.sort((a, b) => Number(!a.price) - Number(!b.price))]);
}

/** "1,350 บาท (ลดเหลือ 981)" as the price paid now and the usual one; any other wording is shown as written. */
export function priceParts(price: string): { now: string; usual?: string } {
  const sale = /^([\d,.]+) บาท \(ลดเหลือ ([\d,.]+)\)$/.exec(price.trim());
  return sale ? { now: `${sale[2]} บาท`, usual: `${sale[1]} บาท` } : { now: price };
}

export const lines = (text = '') => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** "Name: detail" lines, such as a product line and what it is for. */
export function namedLine(line: string): { name?: string; text: string } {
  const parts = /^([^:]{1,60}): (.+)$/.exec(line);
  return parts ? { name: parts[1], text: parts[2] } : { text: line };
}

const channels: Record<string, string> = { 'facebook.com': 'Facebook', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'youtube.com': 'YouTube', 'x.com': 'X' };
/** A short name for a brand's channel; undefined when the line is not a web address. */
export function channelLabel(line: string): string | undefined {
  if (!/^https?:\/\/\S+$/.test(line) || !URL.canParse(line)) return undefined;
  const host = new URL(line).hostname.replace(/^www\./, '');
  return channels[host] ?? host;
}

/** What choosing a product writes into product slot 1 or 2 of a brief. */
export const briefProduct = (slot: number, brand: BrandProfile, product: BrandProduct): Record<string, string> => ({
  [`product_${slot}_brand`]: brand.name, [`product_${slot}_name`]: product.name, [`product_${slot}_price`]: product.price,
  [`product_${slot}_info`]: product.info, [`product_${slot}_selling`]: product.selling, [`product_${slot}_link`]: product.link,
});
