import { amount, price } from '../../lib/clipMetrics';
import { byFeatured } from '../../lib/featuredBrands';
import type { BrandProduct, HomeBrand } from '../home/BrandTable';
import { brandModels } from '../sugar/brandModels';
import type { BrandProfile } from './brands';
import { marketItems, ownItems, type ShowItem } from './showcase';

/** A brand on the compare page; ours bring what the team wrote about them, with or without collected clips. */
export type DuelBrand = HomeBrand & { own?: BrandProfile };
/** A product to compare; `sold` is Kalodata's record of it. Kalodata's price comes first, level with the rival's. */
export type DuelItem = ShowItem & { sold?: BrandProduct; prices: { now: string; usual?: string; source: 'Kalodata' | 'Our Brand' }[] };

/** One of our brands before any of its clips are collected; its id is negative so it never meets a collected brand's. */
const uncollected = (own: BrandProfile): DuelBrand => ({
  own, own_profile_id: own.id, brand_id: -own.id, brand_name: own.name, run_id: null, run_date: null, status: '', message: '', fingerprint: null, job_id: null,
  source_label: '', source_url: '', highlight: '', idea: '', clips: [], average_views: null, views_count: 0, sales_total: null, sales_count: 0, clip_count: 0, analyzed_count: 0,
});

/** Our brands, the ones with clips and then the most products to show first, apart from everyone else's. */
export function duelBrands(market: HomeBrand[], profiles: BrandProfile[]): { ours: DuelBrand[]; rivals: DuelBrand[] } {
  const ours = [
    ...market.filter((brand) => brand.own_profile_id != null).map((brand) => ({ ...brand, own: profiles.find((own) => own.id === brand.own_profile_id) })),
    ...profiles.filter((own) => !market.some((brand) => brand.own_profile_id === own.id)).map(uncollected),
  ];
  const models = (brand: DuelBrand) => brandModels(brand.brand_name).length;
  return {
    ours: ours.sort((a, b) => Number(!a.run_date) - Number(!b.run_date) || models(b) - models(a) || a.brand_name.localeCompare(b.brand_name)),
    rivals: market.filter((brand) => brand.own_profile_id == null).sort(byFeatured),
  };
}

/** The brands the address names. With fewer than two, one of ours stands beside a rival, ours first. */
export function pickBrands(ids: number[], ours: DuelBrand[], rivals: DuelBrand[], max: number): DuelBrand[] {
  const all = [...ours, ...rivals];
  const unique = (list: (DuelBrand | undefined)[]) => [...new Set(list)].filter((brand) => brand !== undefined);
  // A link made before our clips were collected keeps working after.
  const named = unique(ids.map((id) => all.find((brand) => brand.brand_id === id || brand.own_profile_id === -id))).slice(0, max);
  if (named.length > 1) return named;
  const left = ours.includes(named[0]) ? named[0] : ours[0];
  return unique([left, named[0] === left ? undefined : named[0], ...rivals, ...ours]).slice(0, 2);
}

/** What a brand can put on its stand: our lead products, the ones its clips sell first, then whatever else the clips sell. */
export function duelItems(brand: DuelBrand): DuelItem[] {
  const priced = (item: ShowItem, source: 'Kalodata' | 'Our Brand') => item.price ? [{ ...item.price, source }] : [];
  const inClips: DuelItem[] = marketItems(brand, price, amount).map((item, index) => ({ ...item, sold: brand.products![index], prices: priced(item, 'Kalodata') }));
  if (!brand.own) return inClips;
  const models = brandModels(brand.own.name);
  const lead = ownItems(brand.own, models).map((item): DuelItem => {
    // The shop writes the same product its own way: "Round Lab 1025 Dokdo Toner 200ml [Official]".
    const model = models.find((entry) => entry.id === item.model), name = (model?.match ?? model?.name ?? item.name).toLowerCase();
    const twin = inClips.find((entry) => entry.name.toLowerCase().includes(name));
    return { ...item, sold: twin?.sold, link: item.link ?? twin?.link, prices: [...(twin?.prices ?? []), ...priced(item, 'Our Brand')] };
  });
  return [...lead.filter((item) => item.sold), ...lead.filter((item) => !item.sold), ...inClips.filter((item) => !lead.some((own) => own.sold === item.sold))];
}

/** "981 บาท" the way Kalodata's prices are shown, so two prices read alike. */
export const baht = (text: string) => text.replace(/^([\d,.]+) บาท$/, '฿$1');
