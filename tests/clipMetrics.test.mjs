import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/clipMetrics.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { amount, durationBadge, durationRange, durationText, watchedText } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('figures get even spacing and a unit, whichever way Kalodata wrote them', () => {
  assert.equal(amount('1.72ล้าน', 'วิว'), '1.72 ล้านวิว');
  assert.equal(amount('6.1พัน', 'ชิ้น'), '6.1 พันชิ้น');
  assert.equal(amount('1131', 'ชิ้น'), '1,131 ชิ้น');
  assert.equal(amount('853.1K', 'วิว'), '853.1K วิว');
  assert.equal(amount('0', 'ชิ้น'), '0 ชิ้น');
  assert.equal(amount('฿2.55ล้าน'), '฿2.55 ล้าน');
  assert.equal(amount('฿3.58 แสน'), '฿3.58 แสน');
  assert.equal(amount('23.5%'), '23.5%');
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
