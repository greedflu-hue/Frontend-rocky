import type { Runs } from '../../api';

export interface MissingBrands { runId: string; createdAt: string; names: string[] }

/**
 * Saved brands whose newest round brought no clips, grouped by that round, newest first.
 * A round someone stopped says nothing about its brands, and a brand in a running round is still on its way.
 */
export function missingBrands({ runs, saved_brands }: Pick<Runs, 'runs' | 'saved_brands'>): MissingBrands[] {
  const undecided = new Map(saved_brands.map((brand) => [brand.id, brand.name]));
  const groups: MissingBrands[] = [];
  for (const run of runs) {
    if (!run.active && run.status === 'stopped') continue;
    const names: string[] = [];
    for (const brand of run.selection?.brands ?? []) {
      const name = undecided.get(brand.id);
      if (name === undefined) continue;
      undecided.delete(brand.id);
      if (!run.active && run.missing_brand_ids?.includes(brand.id)) names.push(name || brand.name || 'แบรนด์ที่ยังไม่มีชื่อ');
    }
    if (names.length) groups.push({ runId: run.id, createdAt: run.created_at, names });
  }
  return groups;
}
