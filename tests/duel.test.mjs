import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const files = ['lib/clipMetrics', 'lib/featuredBrands', 'features/sugar/brandModels', 'features/brands/brands', 'features/brands/showcase', 'features/brands/duel'];
const code = (await Promise.all(files.map((file) => readFile(new URL(`../src/${file}.ts`, import.meta.url), 'utf8')))).join('\n').replace(/^import .*;\r?$/gm, '');
const { duelBrands, duelItems, pickBrands, baht } = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));

const market = (brand_id, brand_name, own_profile_id = null) => ({ brand_id, brand_name, own_profile_id, run_date: '2026-12-28T01:50:00Z', products: [{ id: `k${brand_id}`, name: 'Mask', category: '', image_url: '', url: '', price: '฿269.00', selling_points: [], units_label: '', revenue_label: '', date_label: '', clip_count: 5 }] });
const product = (id, name, more) => ({ id, name, category: '', price: '', info: '', selling: '', problem: '', benefit: '', proof: '', link: '', source: '', ...more });
const profiles = [{ id: 6, name: 'Shugar', data: {}, products: [] }, { id: 2, name: 'Round Lab', data: {}, products: [product(9, 'Plain'), product(1, '1025 Dokdo Toner', { price: '900 บาท (ลดเหลือ 700)' })] }];
const rows = [market(30, 'Zed'), market(12, 'her hyness'), market(20, 'SkintificTH')];
const names = (list) => list.map((brand) => brand.brand_name);

test('compare opens with our brand on the left of a rival, before any of our clips are collected', () => {
  const { ours, rivals } = duelBrands(rows, profiles);
  assert.deepEqual([names(ours), names(rivals)], [['Round Lab', 'Shugar'], ['SkintificTH', 'her hyness', 'Zed']]);
  const pick = (...ids) => names(pickBrands(ids, ours, rivals, 3));
  assert.deepEqual(pick(), ['Round Lab', 'SkintificTH']);
  assert.deepEqual(pick(12), ['Round Lab', 'her hyness']);
  assert.deepEqual(pick(-6), ['Shugar', 'SkintificTH']);
  assert.deepEqual(pick(12, 20), ['her hyness', 'SkintificTH'], 'two named brands stay as asked');
  assert.deepEqual(pick(20, 20, 999), ['Round Lab', 'SkintificTH']);
  assert.deepEqual(pick(30, 20, 12, -2), ['Zed', 'SkintificTH', 'her hyness']);
});

test('once our clips are collected the old address opens the same brand, and it leads', () => {
  const { ours, rivals } = duelBrands([...rows, market(40, 'Shugar Official', 6)], profiles);
  assert.deepEqual(names(ours), ['Shugar Official', 'Round Lab']);
  assert.equal(ours[0].own.id, 6);
  assert.deepEqual(names(pickBrands([-6], ours, rivals, 3)), ['Shugar Official', 'SkintificTH']);
});

test('without access to our own records rivals still compare', () => {
  const { ours, rivals } = duelBrands(rows, []);
  assert.deepEqual(names(pickBrands([], ours, rivals, 3)), ['SkintificTH', 'her hyness']);
  assert.deepEqual(names(pickBrands([12], ours, rivals, 3)), ['her hyness', 'SkintificTH']);
  assert.deepEqual(pickBrands([], [], [], 3), []);
});

test('our stand holds a modelled product with its price; a rival brings what its clips sell', () => {
  const { ours, rivals } = duelBrands(rows, profiles);
  const [toner] = duelItems(ours[0]), [mask] = duelItems(rivals[0]);
  const ourPrice = { now: '700 บาท', usual: '900 บาท', source: 'Our Brand' };
  assert.deepEqual([toner.model, toner.prices, toner.sold], ['dokdo', [ourPrice], undefined]);
  // Its clips sell the same product under the shop's own name: one entry, with our model, Kalodata's sales and both prices.
  const clips = [{ ...market(1, '').products[0], id: 'pad', name: 'Dokdo Pad' }, { ...market(1, '').products[0], id: 'ton', name: '[Official] Round Lab 1025 DOKDO Toner 200ml', price: '฿465.00' }];
  const soap = product(5, 'Soybean Panthenol Cream 80 มล.');
  const items = duelItems({ ...ours[0], own: { ...ours[0].own, products: [product(4, 'Birch Juice Moisturizing Pad'), soap, ...ours[0].own.products] }, products: clips });
  assert.deepEqual(items.map((item) => [item.model, item.sold?.id, item.prices]), [['dokdo', 'ton', [{ now: '฿465', source: 'Kalodata' }, ourPrice]], ['soybean', undefined, []], ['birchpad', undefined, []], [undefined, 'pad', [{ now: '฿269', source: 'Kalodata' }]]]);
  assert.deepEqual([mask.model, mask.prices, mask.sold.id], [undefined, [{ now: '฿269', source: 'Kalodata' }], 'k20']);
  assert.deepEqual([baht('700 บาท'), baht('1,190 บาท'), baht('฿269'), baht('เริ่มที่ 90 บาท')], ['฿700', '฿1,190', '฿269', 'เริ่มที่ 90 บาท']);
});
