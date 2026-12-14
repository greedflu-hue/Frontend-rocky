import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/home/homeTable.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { sortRows, nextSort, barShare, percent, statusTone, shortNumber, cleanHookLine, rowStatus } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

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
