import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/clipMetrics.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { amount, amountNumber, durationBadge, durationRange, durationText, price, watchedText } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('figures get even spacing and a unit, whichever way Kalodata wrote them', () => {
  assert.equal(amount('1.72ล้าน', 'วิว'), '1.72 ล้านวิว');
  assert.equal(amount('6.1พัน', 'ชิ้น'), '6.1 พันชิ้น');
  assert.equal(amount('1131', 'ชิ้น'), '1,131 ชิ้น');
  assert.equal(amount('0', 'ชิ้น'), '0 ชิ้น');
  assert.equal(amount('฿2.55ล้าน'), '฿2.55 ล้าน');
  assert.equal(amount('฿3.58 แสน'), '฿3.58 แสน');
  assert.equal(amount('23.5%'), '23.5%');
});

test('English scales read the same as Thai ones', () => {
  assert.equal(amount('1.54m', 'วิว'), '1.54 ล้านวิว');
  assert.equal(amount('853.1K', 'วิว'), '8.53 แสนวิว');
  assert.equal(amount('฿344.61k'), '฿3.45 แสน');
  assert.equal(amount('54.1K', 'วิว'), '5.41 หมื่นวิว');
  assert.equal(amount('1.2K', 'ชิ้น'), '1.2 พันชิ้น');
  assert.equal(amount('999.99K', 'วิว'), '1 ล้านวิว');
  assert.equal(amount('฿1.5B'), '฿1,500 ล้าน');
  assert.equal(amount('0.5K', 'วิว'), '500 วิว');
  assert.equal(amount('0K', 'วิว'), '0 วิว');
});

test('missing figures stay a dash and unknown text is left alone', () => {
  for (const value of [undefined, null, '', ' ']) assert.equal(amount(value, 'ชิ้น'), '—');
  assert.equal(amount('1.5K-2K', 'ชิ้น'), '1.5K-2K');
});

test('clip length reads in minutes and seconds', () => {
  assert.equal(durationText(17), '17 วินาที');
  assert.equal(durationText(60), '1 นาที');
  assert.equal(durationText(154), '2 นาที 34 วินาที');
  assert.equal(durationRange(17, 154), '17 วิ. – 2:34 นาที');
  assert.equal(durationRange(17, 17), '');
  assert.equal(durationRange(null, null), '');
  assert.equal(durationBadge(59), '59 วิ.');
  assert.equal(durationBadge(65), '1:05 นาที');
});

test('watch time is read against the clip length, and replays may pass 100%', () => {
  assert.equal(watchedText(12, 47), '12 จาก 47 วินาที (26%)');
  assert.equal(watchedText(18.5, 16), '18.5 จาก 16 วินาที (116%)');
  assert.equal(watchedText(12, null), '12 วินาที');
});

test('writes a single price out in full', () => {
  assert.equal(price('฿3.00พัน'), '฿3,000');
  assert.equal(price('1.29k'), '฿1,290');
  assert.equal(price('฿1.2 หมื่น'), '฿12,000');
  assert.equal(price('฿299.00'), amount('฿299.00'));
  assert.equal(price('฿100 - ฿200'), '฿100 - ฿200');
  assert.equal(price(null), '—');
});

test('reads a figure as a number whichever way the round wrote it', () => {
  assert.equal(amountNumber('฿180.73K'), 180730);
  assert.equal(amountNumber('3.45แสน'), 345000);
  assert.equal(amountNumber('1,131'), 1131);
  assert.equal(amountNumber('0'), 0);
  assert.equal(amountNumber('฿100 - ฿200'), null);
  assert.equal(amountNumber(''), null);
});
