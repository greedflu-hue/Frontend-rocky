import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const load = async (path, change = (text) => text) => {
  const source = change(await readFile(new URL(path, import.meta.url), 'utf8'));
  return 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64');
};
const content = await load('../src/features/content/content.ts');
const { parts, sheet, briefStep, briefStage, changedKeys, openChanges, stillUnsaved, filled, needed, aiFields, aiEmpty, aiUntouched } = await import(await load('../src/features/briefs/brief.ts', (text) => text.replace('../content/content', content)));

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

test('the reading view leaves no field out', () => {
  const read = new Set([...Object.values(sheet).flat(), 'campaign', 'main_product']);
  const lost = parts.flatMap((part) => part.groups.flatMap((group) => group.fields.map((field) => field.key))).filter((key) => !read.has(key) && !/^(product_\d_(brand|name|price|info|selling|link)|scene_\d_(points|hook|visual|ref))$/.test(key));
  assert.deepEqual(lost, []);
});

test('a brief waits for one side at a time, then follows the job in the calendar', () => {
  const at = (status, item = null) => ['demo', 'mook', 'boss'].map((username) => briefStep({ status, item, kol: 'mook', manager: 'demo' }, { username, owner: username === 'boss' }).turn).join(' ');
  assert.deepEqual(['draft', 'sent', 'changes_requested'].map((status) => at(status)), ['me wait wait', 'wait me wait', 'me wait wait']);
  assert.equal(at('accepted', { status: 'draft' }), 'wait me wait');
  assert.equal(at('accepted', { status: 'pending_lead' }), 'wait wait me');
  assert.deepEqual([briefStage({ item: null }), briefStage({ item: { status: 'posted' } })], [0, 4]);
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
