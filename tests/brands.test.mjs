import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/brands/brands.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { ownFirst, groupProducts, briefProduct, priceParts, namedLine, channelLabel } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const products = [{ name: 'Toner', category: 'โทนเนอร์', price: '', info: 'ซิก้า' }, { name: 'Pad', category: 'โทนเนอร์', price: '419 บาท', info: '' }, { name: 'Lip', category: '', price: '', info: '' }];

test('products are grouped with Thai prices first, and the search reads every word', () => {
  assert.deepEqual(groupProducts(products, '').map(([name, list]) => [name, list.map((entry) => entry.name)]), [['โทนเนอร์', ['Pad', 'Toner']], ['อื่นๆ', ['Lip']]]);
  assert.deepEqual(groupProducts(products, 'toner ซิก้า').flatMap(([, list]) => list.map((entry) => entry.name)), ['Toner']);
});

test('our own shop leads the brands, the rest keep their order', () => {
  assert.deepEqual(ownFirst([{ name: 'Celimax' }, { name: 'Laka' }, { name: 'Shugar' }]).map(({ name }) => name), ['Shugar', 'Celimax', 'Laka']);
});

test('choosing a product replaces every field of its slot, blanks included', () => {
  const fields = briefProduct(2, { name: 'Laka' }, { name: 'Tint', price: '', info: 'i', selling: '', link: 'l' });
  assert.deepEqual(fields, { product_2_brand: 'Laka', product_2_name: 'Tint', product_2_price: '', product_2_info: 'i', product_2_selling: '', product_2_link: 'l' });
});

test('prices, product lines and channels are split for reading, and odd wording is kept as written', () => {
  assert.deepEqual(priceParts('1,350 บาท (ลดเหลือ 981)'), { now: '981 บาท', usual: '1,350 บาท' });
  assert.deepEqual(priceParts('เริ่มต้น 590 บาท'), { now: 'เริ่มต้น 590 บาท' });
  assert.deepEqual(namedLine('Dual Barrier: ดูแลเกราะผิว'), { name: 'Dual Barrier', text: 'ดูแลเกราะผิว' });
  assert.deepEqual(namedLine('https://laka.co.kr'), { text: 'https://laka.co.kr' });
  assert.deepEqual(['https://www.tiktok.com/@a', 'https://laka.co.kr', 'สาขาสยาม', 'javascript:alert(1)'].map(channelLabel), ['TikTok', 'laka.co.kr', undefined, undefined]);
});
