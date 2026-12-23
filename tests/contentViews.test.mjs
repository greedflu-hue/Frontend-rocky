import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/content/content.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { monthDays, boardColumns, stageOf, nextStep, itemStep, retryText, daysUntil, dueText, reminderText, nearestMonth, missingFields } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

const statuses = [...source.match(/type ContentStatus = ([^;]+);/)[1].matchAll(/'(\w+)'/g)].map((entry) => entry[1]);
const mook = { username: 'mook', owner: false }, nate = { username: 'nate', owner: true }, other = { username: 'other', owner: false };

test('each step belongs to exactly the person who has to act', () => {
  const turns = (status, extra) => [mook, nate, other].map((viewer) => nextStep({ status, creator: 'mook', ...extra }, viewer).turn).join(' ');
  for (const status of ['draft', 'need_revision', 'concept_approved', 'draft_need_revision', 'draft_approved']) assert.equal(turns(status), 'me wait wait', status);
  for (const status of ['pending_lead', 'draft_pending_lead']) assert.equal(turns(status), 'wait me wait', status);
  for (const status of ['ai_reviewing', 'draft_ai_reviewing']) assert.equal(turns(status), 'wait wait wait', status);
  assert.equal(turns('posted'), 'done done done');
  assert.equal(turns('posted', { results: 'due' }), 'me wait wait');
  assert.ok(statuses.every((status) => nextStep({ status, creator: 'mook' }, mook).text));
});

test('the numbers are asked for once the post is old enough, and only until they are in', () => {
  const item = { status: 'posted', creator: 'mook', platforms: ['IG'], plan_date: '2027-01-10', pillar: '', format: '', concept_name: '', caption: '', hashtags: '', storyboard: '', assets: [], metrics: {}, performance_feedback: {}, actual_post_date: '2027-01-10' };
  const turn = (now, change) => itemStep({ ...item, ...change }, mook, 7, now).turn;
  assert.deepEqual([turn('2027-01-16'), turn('2027-01-17')], ['done', 'me']);
  assert.equal(turn('2027-01-20', { performance_feedback: { pending: true }, metrics: { IG: {} } }), 'wait');
  assert.equal(turn('2027-01-20', { performance_feedback: { score: 82 }, metrics: { IG: {} } }), 'done');
});

test('a busy AI is named, with the time of the next try until that time has passed', () => {
  const retry = '2026-12-23T09:15:23Z';
  for (const job of [{ status: 'ai_reviewing' }, { status: 'draft_ai_reviewing' }, { status: 'posted', results: 'reading' }]) {
    assert.deepEqual(nextStep({ ...job, creator: 'mook', retry }, mook), { turn: 'wait', text: 'AI ไม่ว่าง รอลองใหม่' });
    assert.match(nextStep({ ...job, creator: 'mook', retry: null }, mook).text, /^AI กำลัง/);
  }
  assert.match(retryText(retry, Date.parse('2026-12-23T09:01:00Z')), /ราว 16:15 น\. ไม่ต้องส่งซ้ำ/);
  assert.match(retryText(retry, Date.parse('2026-12-23T09:16:00Z')), /^ระบบกำลังจะลองใหม่เอง ไม่ต้องส่งซ้ำ/);
});

test('due days follow the Bangkok calendar', () => {
  const now = new Date('2026-12-22T18:00:00Z'); // already the 23rd in Bangkok
  assert.deepEqual(['2026-12-22T23:00', '2026-12-23', '2026-12-25T00:00'].map((value) => daysUntil(value, now)), [-1, 0, 2]);
  assert.deepEqual(['2026-12-22T23:00', '2026-12-23', '2026-12-25', ''].map((value) => dueText('โพสต์', value, now)), ['เลยวันโพสต์มา 1 วัน', 'โพสต์วันนี้', 'โพสต์อีก 2 วัน', '']);
});

test('a job from a brief says which fields are still empty before it can be sent', async () => {
  const full = { plan_date: '2027-01-22', pillar: 'Awareness', platforms: ['IG'], format: 'Short Video', concept_name: 'x', caption: 'x', hashtags: '#x', storyboard: 'x', ads: false, ad_budget: null };
  const labels = (change) => missingFields({ ...full, ...change }).map(({ label }) => label);
  assert.deepEqual(labels({}), []);
  assert.deepEqual(labels({ pillar: '', platforms: [], format: '', caption: '' }), ['Content Pillar', 'แพลตฟอร์ม', 'Format', 'แคปชัน']);
  assert.deepEqual(labels({ ads: true }), ['งบ Ads']);
  assert.deepEqual(labels({ ads: true, ad_budget: 0 }), []);
  const form = await readFile(new URL('../src/features/content/ItemFormDialog.tsx', import.meta.url), 'utf8');
  const empty = missingFields({ ...full, plan_date: '', pillar: '', platforms: [], format: '', concept_name: '', caption: '', hashtags: '', storyboard: '', ads: true });
  for (const { field } of empty) assert.ok(form.includes(`id="${field.replace(/^content-platform-FB$/, 'content-platform')}`) || form.includes('id={`content-platform-${name}`}'), field);
  const api = await readFile(new URL('../../backend/library/content.py', import.meta.url), 'utf8').catch(() => null); // the published frontend has no backend beside it
  if (api) assert.deepEqual([...api.match(/^REQUIRED = \{([\s\S]*?)\}/m)[1].matchAll(/: "([^"]+)"/g)].map((m) => m[1]), empty.slice(0, -1).map(({ label }) => label));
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
  assert.deepEqual(boardColumns.flatMap((column) => column.statuses).sort(), [...statuses].sort());
  assert.deepEqual(['draft', 'draft_pending_lead', 'draft_approved', 'posted'].map(stageOf), [1, 2, 3, 4]);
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

const typing = await readFile(new URL('../src/features/content/typing.ts', import.meta.url), 'utf8');
const { changed } = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(typing.replace(/^import .*$/m, ''), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText).toString('base64'));

test('only typing that differs from what is saved is kept and asked about', () => {
  const saved = { caption: 'เดิม', platforms: ['TikTok'], ads: false };
  assert.deepEqual(changed(saved, {}), {});
  assert.deepEqual(changed(saved, { caption: 'เดิม', platforms: ['TikTok'], ads: false }), {});
  assert.deepEqual(changed(saved, { caption: '', platforms: ['TikTok', 'IG'], ads: false }), { caption: '', platforms: ['TikTok', 'IG'] });
});

test('every way to close a form goes through the same question', async () => {
  const form = await readFile(new URL('../src/components/FormDialog.tsx', import.meta.url), 'utf8');
  assert.equal(form.match(/onClose\(\)/g).length, 1); // only inside close(), which asks first
  assert.doesNotMatch(form, /onClick=\{onClose\}/);
});
