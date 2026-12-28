/** Products modelled in 3D. The shapes and labels were drawn again from shop photos. */
/** `match` is the start of the product's catalogue name, when it differs from the model's. */
export type BrandModel = { id: string; name: string; tint: string; match?: string };
const models: [match: string, items: BrandModel[]][] = [
  ['bioheal', [{ id: 'lift', name: 'Probioderm 3D Lifting Cream', tint: '#ddcff3' }, { id: 'remodel', name: 'Probioderm Collagen Remodeling Serum', tint: '#e6dbf5' }, { id: 'balm', name: 'Probioderm Collagen Volume Lip Balm', tint: '#f7d3da' }, { id: 'mist', name: 'Panthecell Repair Cica Cream Mist', tint: '#cfe9dc' }]],
  ['round lab', [{ id: 'dokdo', name: '1025 Dokdo Toner', tint: '#c7e4f5' }, { id: 'birch', name: 'Birch Juice Moisturizing Sunscreen', tint: '#d3e6f7' }, { id: 'soybean', name: 'Soybean Panthenol Cream', tint: '#f7d6c4' }, { id: 'birchpad', name: 'Birch Juice Moisturizing Pad', tint: '#cfe3f3' }]],
  ['celimax', [{ id: 'noni', name: 'The Real Noni Energy Ampoule', tint: '#d9ebc3' }, { id: 'bha', name: 'Ji Woo Gae Heartleaf BHA Peeling Pad', tint: '#dce7d2' }, { id: 'barrier', name: 'Dual Barrier Skin Wearable Cream', tint: '#dfe3e7' }, { id: 'stick', name: 'Oil Control Mattifying Sun Stick', tint: '#fbd5da' }]],
  ['laka', [{ id: 'fruity', name: 'Fruity Glam Tint', tint: '#f3cdc6' }, { id: 'glow', name: 'Bonding Glow Lipstick', tint: '#f6d8c6' }, { id: 'jelling', name: 'Jelling Nude Gloss', tint: '#f8d1c8' }, { id: 'silk', name: 'Love Silk Blush', tint: '#f9ccd5' }]],
  ['dinto', [{ id: 'blur', name: 'Blur-Glowy Lip Tint', tint: '#e9cfcf' }, { id: 'mirror', name: 'Mirrorless Lip Oil Gloss', tint: '#fbdcd8' }, { id: 'wendy', name: 'Be My Wendy Blusher', match: 'Be My Wendy Marshmallow', tint: '#f8cdd0' }, { id: 'shadow', name: 'Blur-Finish Shadow', tint: '#ecd5d2' }]],
  ['eqqualberry', [{ id: 'vita', name: 'Vitamin Illuminating Serum', tint: '#fdeaa0' }, { id: 'baku', name: 'Bakuchiol Plumping Serum', tint: '#ddd0f2' }, { id: 'nad', name: 'NAD+ Peptide Boosting Serum', tint: '#fbd0dc' }, { id: 'pool', name: 'Swimming Pool Toner', tint: '#d2e8e0' }]],
  ['shugar', [{ id: 'bag', name: 'ร้าน Shugar', tint: '#f8d5d3' }]],
];
export const brandModels = (name: string): BrandModel[] => models.find(([match]) => name.toLowerCase().includes(match))?.[1] ?? [];

/** The model that stands on a brand's tower: its own product, or a plain stand-in that only carries the name. */
export const towerModel = (name: string, order: number) => brandModels(name)[0]?.id ?? plainModel(name, order);
/** A stand-in carrying only the brand's name. */
export const plainModel = (name: string, order: number) => `plain|${order}|${name.replaceAll('|', ' ')}`;

/** Names short enough for the small space under a tower: "COSRX Thailand Official" is "COSRX", unless two brands would read the same. */
export function towerNames(names: string[]): string[] {
  const short = names.map((name) => name.replace(/(?:[\s_]+(?:official|thailand|th|store|shop))+$/i, '') || name);
  return short.map((name, index) => short.some((other, at) => at !== index && other.toLowerCase() === name.toLowerCase()) ? names[index] : name);
}

/** A round step so the tallest tower is at most nine cubes. */
export function cubeUnit(highest: number): number {
  if (!(highest > 0)) return 1;
  const raw = highest / 9, size = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((step) => step * size).find((step) => step >= raw * (1 - 1e-9))!;
}
