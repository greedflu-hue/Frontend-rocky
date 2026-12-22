import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/content/content.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { stepsDone, monthDays, boardColumns, statusLabels, reminderText, nearestMonth } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('the track moves with the workflow and counts proofs', () => {
  const at = (status, ...proofs) => stepsDone({ status, platforms: ['FB', 'IG'], assets: proofs.map((platform) => ({ kind: 'proof', platform })) });
  assert.deepEqual(['draft', 'pending_lead', 'concept_approved', 'draft_need_revision', 'draft_pending_lead', 'posted'].map((s) => at(s)), [0, 0, 1, 1, 2, 5]);
  assert.equal(at('draft_approved', 'IG'), 3);
  assert.equal(at('draft_approved', 'IG', 'FB'), 4); // only the chosen platforms
});

test('each reminder day says what the brief asks for', () => {
  const due_at = '2026-12-25T12:00:00+07:00';
  const title = (days_left) => reminderText({ due_at, target_month: '2027-01', days_left }).title;
  assert.match(title(5), /^กำหนดส่ง Content Calendar \+ Concept ของเดือนมกราคม 2570/);
  assert.equal(title(4), title(5));
  assert.deepEqual([3, 2, 1].map(title), [3, 2, 1].map((days) => `เหลือเวลาอีก ${days} วัน ถึงกำหนดส่งงาน`));
  assert.equal(title(0), 'วันนี้ถึงกำหนดส่งงาน ก่อนเวลา 12.00 น.');
  assert.equal(reminderText({ due_at: '2026-12-05T00:05:00+07:00', target_month: '2027-01', days_left: 4 }).detail, 'ส่งภายในวันที่ 5 เวลา 00.05 น.');
});

test('every status has exactly one board column', () => {
  assert.deepEqual(boardColumns.flatMap((column) => column.statuses).sort(), Object.keys(statusLabels).sort());
});

test('a month starts on its weekday with Monday first', () => {
  const days = monthDays('2027-01'); // 1 Jan 2027 is a Friday
  assert.equal(days.indexOf('2027-01-01'), 4);
  assert.equal(days.at(-1), '2027-01-31');
  assert.equal(monthDays('2028-02').filter(Boolean).length, 29);
});

test('an empty month points to the next month with work, or else the latest one before', () => {
  const months = ['2026-10', '2026-12', '2027-02'];
  assert.deepEqual(['2027-01', '2027-02', '2027-03', '2026-11'].map((month) => nearestMonth(months, month)), ['2027-02', '2026-12', '2027-02', '2026-12']);
  assert.equal(nearestMonth([], '2027-01'), undefined);
});
