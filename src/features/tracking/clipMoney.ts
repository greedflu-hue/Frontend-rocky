import type { TrackedPost } from './tracking';

export type ClipMoney = {
  creator_cost: number | null; product_cost: number | null; ad_cost: number | null;
  sales_revenue: number | null; units_sold: number | null;
};

/** Everything spent on a clip. Null means nobody filled in a cost, which is not the same as zero. */
export function totalCost(money: ClipMoney): number | null {
  const costs = [money.creator_cost, money.product_cost, money.ad_cost].filter((value) => value != null);
  return costs.length ? costs.reduce((sum, value) => sum + value, 0) : null;
}

export type MoneyGroup = { name: string; clips: number; cost: number | null; sales: number | null; compared: number; perBaht: number | null };

const add = (sum: number | null, value: number | null) => value == null ? sum : (sum ?? 0) + value;

/** Adds up clips by campaign or KOL. Sales per baht uses only clips with both a cost and sales, or a half-filled clip would bend it. */
export function moneyBy(posts: TrackedPost[], key: 'campaign' | 'kol_name'): MoneyGroup[] {
  const groups = new Map<string, MoneyGroup & { pairedCost: number; pairedSales: number }>();
  for (const post of posts) {
    if (!post.money) continue;
    const cost = totalCost(post.money), sales = post.money.sales_revenue;
    const name = post[key].trim();
    if (!name && cost == null && sales == null) continue;
    const id = name.toLocaleLowerCase();
    const group = groups.get(id) ?? { name, clips: 0, cost: null, sales: null, compared: 0, perBaht: null, pairedCost: 0, pairedSales: 0 };
    group.clips += 1;
    group.cost = add(group.cost, cost);
    group.sales = add(group.sales, sales);
    if (cost != null && sales != null) { group.compared += 1; group.pairedCost += cost; group.pairedSales += sales; }
    groups.set(id, group);
  }
  return [...groups.values()]
    .map(({ pairedCost, pairedSales, ...group }) => ({ ...group, perBaht: pairedCost > 0 ? pairedSales / pairedCost : null }))
    .sort((a, b) => Number(!a.name) - Number(!b.name) || (b.perBaht ?? -1) - (a.perBaht ?? -1) || a.name.localeCompare(b.name));
}
