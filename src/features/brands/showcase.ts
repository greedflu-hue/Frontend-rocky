import type { HomeBrand } from '../home/BrandTable';
import type { BrandModel } from '../sugar/brandModels';
import { isOwnBrand, lines, priceParts, type BrandProfile } from './brands';

/** One product in the large view at the top of a brand's page. */
export type ShowItem = {
  key: string; kind: string; name: string; facts: [label: string, text: string][]; points: string[]; price?: { now: string; usual?: string };
  proof?: string; link?: string; linkLabel: string; model?: string; image?: string; tint: string; problem?: string; benefit?: string;
};
const plainTints = ['#f8d5d3', '#ddcff3', '#c7e4f5', '#d9ebc3', '#fdeaa0'];

/** Our brand's lead products: the ones with a 3D model in the model's order, then others the team wrote a customer problem for. */
export function ownItems(brand: BrandProfile, models: BrandModel[]): ShowItem[] {
  const modelled = models.flatMap((model) => {
    const named = brand.products.filter((product) => product.name.toLowerCase().startsWith((model.match ?? model.name).toLowerCase()));
    const product = named.find((entry) => entry.problem) ?? named[0];
    return product ? [{ product, model: model as BrandModel | undefined }] : [];
  });
  const rest = brand.products.filter((product) => product.problem && !modelled.some((entry) => entry.product === product)).map((product) => ({ product, model: undefined }));
  return [...modelled, ...rest].map(({ product, model }, index) => ({
    key: String(product.id), kind: product.category, name: product.name, points: lines(product.selling),
    facts: ([['ปัญหาของลูกค้า', product.problem], [isOwnBrand(brand) ? 'ร้านช่วยอย่างไร' : 'สินค้าช่วยอย่างไร', product.benefit]] as [string, string][]).filter(([, text]) => text),
    price: product.price ? priceParts(product.price) : undefined, proof: product.proof ? `จุดเด่นมาจาก${product.proof}` : undefined,
    link: /^https?:\/\//.test(product.link) ? product.link : undefined, linkLabel: 'ดูแหล่งที่มา',
    model: model?.id, tint: model?.tint ?? plainTints[index % plainTints.length], problem: product.problem, benefit: product.benefit,
  }));
}

/** Another brand's products as its clips sell them, with the shop's own picture. */
export const marketItems = (brand: HomeBrand, price: (raw: string) => string, amount: (raw: string, unit?: string) => string): ShowItem[] =>
  (brand.products ?? []).map((product, index) => ({
    key: product.id, kind: product.category, name: product.name, points: product.selling_points,
    facts: ([['ขายได้ทุกช่องทาง', product.units_label && amount(product.units_label, 'ชิ้น')], ['รายได้ทุกช่องทาง', product.revenue_label && amount(product.revenue_label)]] as [string, string][]).filter(([, text]) => text),
    price: product.price ? { now: price(product.price) } : undefined, proof: product.date_label ? `ตัวเลขช่วง ${product.date_label}` : undefined,
    link: product.url, linkLabel: 'ดูใน Kalodata', image: product.image_url || undefined, tint: plainTints[index % plainTints.length],
  }));
