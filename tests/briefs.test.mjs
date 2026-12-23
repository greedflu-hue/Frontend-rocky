import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = (await readFile(new URL('../src/features/briefs/brief.ts', import.meta.url), 'utf8')).replace(/^import .*$/m, 'const statusLabels = {};');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { parts, changedKeys, openChanges, stillUnsaved, filled, daysLeft, needed, aiFields, aiEmpty, aiUntouched } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('the form asks for exactly the fields the API knows', async () => {
  const api = await readFile(new URL('../../backend/library/briefs.py', import.meta.url), 'utf8').catch(() => undefined);
  if (!api) return; // the published frontend repository has no backend
  const fields = parts.flatMap((part) => part.groups.flatMap((group) => group.fields));
  assert.equal(new Set(fields.map((field) => field.key)).size, fields.length);
  for (const { key } of fields) assert.ok(api.includes(`"${key.replace(/^(product|scene)_\d_/, '')}"`), key);
});

test('an update marks what the other side changed, never what is being typed', () => {
  assert.deepEqual(changedKeys({ focus: 'a', budget: '1', platforms: ['IG'] }, { focus: 'b', budget: '2', platforms: ['IG'] }, { budget: '3' }), ['focus']);
});

test('a proposal stays open only where the brief says something else', () => {
  assert.deepEqual(openChanges({ scope: '1 คลิป', platforms: ['IG'] }, { scope: '2 คลิป', platforms: ['IG'], caption: '' }), ['scope']);
  assert.deepEqual(openChanges({ scope: '1 คลิป' }), []);
});

test('words typed while a save is on its way stay unsaved', () => {
  assert.deepEqual(stillUnsaved({ focus: 'สีสวย', budget: '5' }, { focus: 'สี', budget: '5' }), { focus: 'สีสวย' });
});

test('blank text does not count as filled', () => {
  assert.equal(filled(parts[0], { campaign: ' ', main_product: 'ลิป', platforms: [] }).done, 1);
});

test('days left follow Bangkok calendar days and stop once the day has passed', () => {
  const now = new Date('2026-12-22T18:00:00Z'); // already the 23rd in Bangkok
  assert.deepEqual(['2026-12-22T23:00', '2026-12-23T08:00', '2026-12-25T00:00', ''].map((value) => daysLeft(value, now)), ['', 'วันนี้', 'อีก 2 วัน', '']);
});

test('an AI draft goes in together only where nobody wrote since', () => {
  const ai = { status: 'complete', asked: ['caption', 'focus', 'mood'], before: { caption: '', focus: 'เดิม', mood: '' }, fields: { caption: 'ก', focus: 'ข', mood: 'ค' }, checks: {}, missing: [], message: '' };
  assert.deepEqual(aiUntouched({ focus: 'เดิม', mood: 'พิมพ์เอง' }, ai), ['caption', 'focus']);
  assert.deepEqual(aiUntouched({ caption: 'ก', focus: 'เดิม' }, ai), ['focus', 'mood']);
  assert.deepEqual(aiUntouched({ focus: 'เดิม' }, { ...ai, checks: { caption: ['24 ชั่วโมง'] } }), ['focus', 'mood']);
  assert.ok(!aiEmpty({ caption: 'มีแล้ว' }).includes('caption'));
  const keys = parts.flatMap((part) => part.groups.flatMap((group) => group.fields.map((field) => field.key)));
  assert.ok(aiFields.every((key) => keys.includes(key)));
});

test('the checklist names what the server requires before sending', async () => {
  const api = await readFile(new URL('../../backend/library/briefs.py', import.meta.url), 'utf8').catch(() => undefined);
  if (!api) return;
  const required = api.match(/^REQUIRED = \{([^}]*)\}/m)[1];
  assert.deepEqual(needed.map(([key, label]) => `${key}:${label}`), [...required.matchAll(/"(\w+)": "([^"]+)"/g)].map((entry) => `${entry[1]}:${entry[2]}`));
});
