export const featuredBrands = [
  'skintificth', 'her hyness', 'jungsaemmool th', 'oukeya', 'time phoria', '3ce',
  'mediheal', 'thedailypal', 'torriden thailand', 'cosrx thailand official',
];

/** Position in the team's main list, or -1 for other brands. */
export const featuredRank = (name: string) => featuredBrands.indexOf(name.toLocaleLowerCase());

/** Sort order: the main list first in its own order, then the rest by name. */
export function byFeatured(a: { brand_name: string }, b: { brand_name: string }): number {
  const ai = featuredRank(a.brand_name), bi = featuredRank(b.brand_name);
  return (ai < 0 ? featuredBrands.length : ai) - (bi < 0 ? featuredBrands.length : bi) || a.brand_name.localeCompare(b.brand_name);
}
