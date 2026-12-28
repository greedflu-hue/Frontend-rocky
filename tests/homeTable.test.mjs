import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/home/homeTable.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { sortRows, nextSort, barShare, percent, statusTone, shortNumber, cleanHookLine, rowStatus, rankThemes, compareVerdict, unevenData, bestSeller } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('sorts numbers both ways and always keeps empty values last', () => {
  const rows = [{ v: 5 }, { v: null }, { v: 20 }, { v: 5 }, { v: 1 }];
  assert.deepEqual(sortRows(rows, (row) => row.v, 'desc').map((row) => row.v), [20, 5, 5, 1, null]);
  assert.deepEqual(sortRows(rows, (row) => row.v, 'asc').map((row) => row.v), [1, 5, 5, 20, null]);
  assert.deepEqual(rows.map((row) => row.v), [5, null, 20, 5, 1], 'input is not mutated');
});

test('sort cycle goes first direction, flipped, then cleared', () => {
  let state = nextSort(null, 'views');
  assert.deepEqual(state, { key: 'views', direction: 'desc' });
  state = nextSort(state, 'views');
  assert.deepEqual(state, { key: 'views', direction: 'asc' });
  assert.equal(nextSort(state, 'views'), null);
  assert.deepEqual(nextSort(state, 'name', 'asc'), { key: 'name', direction: 'asc' });
});

test('bars scale to the largest value and handle missing data', () => {
  assert.equal(barShare(50, 100), 50);
  assert.equal(barShare(100, 100), 100);
  assert.equal(barShare(1, 10_000), 3);
  assert.equal(barShare(null, 100), 0);
  assert.equal(barShare(10, 0), 0);
  assert.equal(percent(3, 4), 75);
  assert.equal(percent(1, 0), 0);
});

test('status tones and Thai short numbers', () => {
  assert.equal(statusTone('complete'), 'done');
  assert.equal(statusTone('running'), 'working');
  assert.equal(statusTone('failed'), 'problem');
  assert.equal(statusTone('needs_analysis'), 'idle');
  assert.equal(shortNumber(null), '—');
  assert.equal(shortNumber(950), '950');
  assert.equal(shortNumber(12_400), '1.2 หมื่น');
  assert.equal(shortNumber(250_000), '2.5 แสน');
  assert.equal(shortNumber(3_450_000), '3.5 ล้าน');
});

test('themes rank by sales per view, and by views until the server sends sales', () => {
  const themes = [{ key: 'a', median_views: 900, sales_per_1000_views: null }, { key: 'b', median_views: 100, sales_per_1000_views: 2 }, { key: 'c', median_views: 500, sales_per_1000_views: 1 }];
  const keys = (list) => rankThemes(list).ranked.map((theme) => theme.key).join('');
  assert.equal(keys(themes), 'bca');
  assert.equal(keys(themes.map(({ key, median_views }) => ({ key, median_views }))), 'acb');
});

test('the compare verdict needs two brands with complete figures', () => {
  const brand = (name, average_views, sales_total, sales_count = 2) => ({ name, average_views, views_count: 2, sales_total, sales_count, clip_count: 2 });
  const verdict = compareVerdict([brand('watched', 5000, 10), brand('seller', 1000, 20)]);
  assert.deepEqual([verdict.seller.name, verdict.watched.name, verdict.last.name], ['seller', 'watched', 'watched']);
  assert.equal(compareVerdict([brand('one', 5000, 10), brand('partial', 1000, 20, 1)]), null);
  assert.equal(compareVerdict([brand('same', 1000, 10), brand('tie', 1000, 10)]), null);
  assert.equal(bestSeller([{ id: 1, views: 1000, sales: 5 }, { id: 2, views: 100, sales: 3 }, { id: 3, views: null, sales: 99 }]).id, 2);
  assert.equal(bestSeller([{ id: 1, views: 1000, sales: 0 }]), undefined);
});

test('totals are only compared between brands with the same days and number of clips', () => {
  const brand = (clip_count, date_range, run_date = '2026-12-28T01:50:00Z') => ({ clip_count, date_range, run_date });
  const month = ['2026-11-28', '2026-12-27'];
  assert.deepEqual(unevenData([brand(5, month), brand(5, [...month], '2026-12-28T09:00:00Z')]), []);
  assert.deepEqual(unevenData([brand(5, month), brand(4, month)]), ['จำนวนคลิปไม่เท่ากัน']);
  assert.deepEqual(unevenData([brand(5, month), brand(5, ['2026-11-15', '2026-12-14'])]), ['ข้อมูลมาจากคนละช่วงวัน']);
  // Without the days, the round's own date stands in; a brand never collected has nothing to clash with.
  assert.equal(unevenData([brand(5), brand(4, null, '2026-12-15T01:00:00Z')]).length, 2);
  assert.deepEqual(unevenData([brand(5, month), brand(0, null, null)]), []);
});

test('cleanHookLine strips the report scaffolding before the hook itself', () => {
  assert.equal(cleanHookLine('(3 วินาทีแรก): - เห็น/ได้ยินอะไร: ภาพชายหนุ่ม'), 'ภาพชายหนุ่ม');
  assert.equal(cleanHookLine('(3 วินาทีแรก) สิ่งที่เห็น/ได้ยิน: ภาพผู้หญิง'), 'ภาพผู้หญิง');
  assert.equal(cleanHookLine('(3 วินาทีแรก): เริ่มด้วยคำถาม'), 'เริ่มด้วยคำถาม');
  assert.equal(cleanHookLine('ภาพ: ไม่ต้องแตะ'), 'ภาพ: ไม่ต้องแตะ');
});

test('rowStatus prefers a saved analysis and flags a job stuck in the queue', () => {
  const now = Date.parse('2026-12-14T12:00:00Z');
  const old = '2026-12-09T03:00:00Z';
  assert.equal(rowStatus({ status: 'queued', job_created_at: old }, now), 'stalled');
  assert.equal(rowStatus({ status: 'failed', message: 'ผู้ดูแลยกเลิกงานที่รอ worker' }, now), 'cancelled');
  assert.equal(rowStatus({ status: 'failed', message: 'Gemini error' }, now), 'failed');
  assert.equal(rowStatus({ status: 'queued', job_created_at: '2026-12-14T11:55:00Z' }, now), 'queued');
  assert.equal(rowStatus({ status: 'queued', job_created_at: old, analysis: {} }, now), 'analyzed');
  assert.equal(rowStatus({ status: 'ready' }, now), 'ready');
});
