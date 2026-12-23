import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const load = (code) => import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
const [brands, showcase, models] = await Promise.all(['features/brands/brands', 'features/brands/showcase', 'features/sugar/brandModels'].map((file) => readFile(new URL(`../src/${file}.ts`, import.meta.url), 'utf8')));
const { ownItems } = await load(brands + showcase.replace(/^import .*;\r?$/gm, ''));
const { brandModels } = await load(models);
const product = (id, name, more) => ({ id, name, category: '', price: '', info: '', selling: '', problem: '', benefit: '', proof: '', link: '', source: '', ...more });

test('lead products follow the 3D models, keep the described variant, and add products the team describes itself', () => {
  const brand = { name: 'Round Lab', products: [product(1, '1025 Dokdo Toner Pad'), product(2, '1025 Dokdo Toner 200 มล.', { problem: 'ผิวแห้ง', selling: 'ข้อ 1\nข้อ 2' }), product(3, 'New Cream', { problem: 'ผิวมัน', link: 'javascript:alert(1)' }), product(4, 'Plain')] };
  const items = ownItems(brand, brandModels(brand.name));
  assert.deepEqual(items.map(({ key, model }) => [key, model]), [['2', 'dokdo'], ['3', undefined]]);
  assert.deepEqual(items[0].points, ['ข้อ 1', 'ข้อ 2']);
  assert.equal(items[1].link, undefined);
});

test('every model finds its product in the starting catalogue', async () => {
  const catalog = JSON.parse(await readFile(new URL('../../backend/library/brand_catalog.json', import.meta.url), 'utf8'));
  for (const brand of catalog.filter((entry) => entry.products.length)) {
    const items = ownItems({ name: brand.name, products: brand.products.map((entry, id) => product(id, entry.name)) }, brandModels(brand.name));
    assert.deepEqual(items.map((item) => item.model), brandModels(brand.name).map((model) => model.id), brand.name);
  }
});
