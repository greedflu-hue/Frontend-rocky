import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/tracking/clipMoney.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { moneyBy, totalCost } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

const money = (changes = {}) => ({ creator_cost: null, product_cost: null, ad_cost: null, sales_revenue: null, units_sold: null, ...changes });
const clip = (campaign, changes, kol_name = '') => ({ campaign, kol_name, money: changes && money(changes) });

test('tells an empty cost from a cost of zero', () => {
  assert.equal(totalCost(money()), null);
  assert.equal(totalCost(money({ product_cost: 0 })), 0);
  assert.equal(totalCost(money({ creator_cost: 5000, ad_cost: 1200.5 })), 6200.5);
});

test('adds up campaigns and compares only clips with both cost and sales', () => {
  const groups = moneyBy([
    clip('12.12', { creator_cost: 1000, sales_revenue: 3000 }),
    clip('12.12 ', { ad_cost: 9000 }),
    clip('Payday', { creator_cost: 100, sales_revenue: 500 }),
    clip('Payday', {}),
    clip('', { sales_revenue: 70 }),
    clip('', {}),
    clip('Hidden', null),
  ], 'campaign');
  assert.deepEqual(groups.map((group) => [group.name, group.clips, group.cost, group.sales, group.compared, group.perBaht]), [
    ['Payday', 2, 100, 500, 1, 5],
    ['12.12', 2, 10000, 3000, 1, 3],
    ['', 1, null, 70, 0, null],
  ]);
});

test('joins the same KOL typed in another case and never divides by zero', () => {
  const [group] = moneyBy([clip('', { ad_cost: 0, sales_revenue: 10 }, 'Ploy'), clip('', {}, 'ploy')], 'kol_name');
  assert.deepEqual([group.name, group.clips, group.perBaht], ['Ploy', 2, null]);
});
