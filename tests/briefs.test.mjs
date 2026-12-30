import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const load = async (path, change = (text) => text) => {
  const source = change(await readFile(new URL(path, import.meta.url), 'utf8'));
  return 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64');
};
const content = await load('../src/features/content/content.ts');
const { filterChoices, inFilter, noBrand, parts, sheet, briefStep, briefStage, changedKeys, openChanges, stillUnsaved, worthSending, filled, datesClash, holdsBack, needed, aiFields, aiBefore, aiEmpty, aiOffered, aiWritten, styleLines, fieldLabel, handoff, notInPdf, pdfName } = await import(await load('../src/features/briefs/brief.ts', (text) => text.replace('../content/content', content)));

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

test('an AI draft stays open only where the brief says something else', () => {
  assert.deepEqual(openChanges({ scope: '1 คลิป', platforms: ['IG'] }, { scope: '2 คลิป', platforms: ['IG'], caption: '' }), ['scope']);
  assert.deepEqual(openChanges({ scope: '1 คลิป' }), []);
});

test('words typed while a save is on its way stay unsaved', () => {
  assert.deepEqual(stillUnsaved({ focus: 'สีสวย', budget: '5' }, { focus: 'สี', budget: '5' }), { focus: 'สีสวย' });
});

test('what was refused is not sent again until something changes', () => {
  assert.deepEqual(worthSending({ kol_url: 'x' }, { kol_url: 'x' }), {});
  assert.deepEqual(worthSending({ kol_url: 'xy' }, { kol_url: 'x' }), { kol_url: 'xy' });
  assert.deepEqual(worthSending({ draft_due: '2', post_at: '3' }, { draft_due: '2' }), { draft_due: '2', post_at: '3' }); // the new day may make the other one right
});

test('blank text does not count as filled', () => {
  assert.equal(filled(parts[0], { campaign: ' ', main_product: 'ลิป', platforms: [] }).done, 1);
});

test('a draft reaches its last step only once everything needed is filled in', () => {
  const data = { kol_url: 'x', campaign: 'x', main_product: 'x', post_at: 'x', draft_due: 'x', platforms: ['IG'], scope: 'x', budget: ' ' };
  assert.deepEqual(holdsBack(data), ['budget', 'credit_term']);
  assert.deepEqual(holdsBack({ ...data, budget: '1', credit_term: '1' }), []);
  assert.deepEqual(holdsBack({ ...data, budget: '1', credit_term: '1', main_product: '' }), ['main_product']);
  // Same rule as the server's: the draft comes before the post, never at the same minute.
  const clash = (draft_due, post_at) => !!datesClash({ ...data, draft_due, post_at });
  assert.deepEqual([clash('2027-01-20T10:00', '2027-01-15T18:00'), clash('2027-01-15T18:00', '2027-01-15T18:00'), clash('2027-01-15T17:59', '2027-01-15T18:00'), clash('', '2027-01-15T18:00'), clash('2027-01-20T10:00', '')], [true, true, false, false, false]);
});

test('everything a brief needs comes before the AI, which works from it', () => {
  const groups = parts[0].groups, before = groups.slice(0, groups.findIndex((group) => group.ai) + 1).flatMap((group) => group.fields.map((field) => field.key));
  assert.deepEqual(needed.map(([key]) => key).filter((key) => !before.includes(key)), []);
  assert.deepEqual(aiFields.filter((key) => before.includes(key)), []); // and what it writes comes after
});

test('the reading view leaves no field out', () => {
  const read = new Set([...Object.values(sheet).flat(), 'campaign', 'main_product', 'kol_url']); // the header shows the KOL
  const lost = parts.flatMap((part) => part.groups.flatMap((group) => group.fields.map((field) => field.key))).filter((key) => !read.has(key) && !/^(product_\d_(brand|name|price|info|selling|link)|scene_\d_(points|hook|visual|ref))$/.test(key));
  assert.deepEqual(lost, []);
});

test('a brief waits for one side at a time, then follows the job in the calendar', () => {
  const at = (status, item = null) => ['demo', 'ploy', 'boss'].map((username) => briefStep({ status, item, kol: '@mook', manager: 'demo' }, { username, owner: username === 'boss' }).turn).join(' ');
  assert.deepEqual(['draft', 'sent'].map((status) => at(status)), ['me wait wait', 'wait wait wait']);
  assert.equal(at('accepted', { status: 'draft' }), 'me wait wait');
  assert.equal(at('accepted', { status: 'pending_lead' }), 'wait wait me');
  assert.deepEqual([briefStage({ item: null }), briefStage({ item: { status: 'posted' } })], [0, 4]);
});

test('AI text can be undone until someone changes it, and is only offered where someone wrote', () => {
  const ai = { status: 'complete', asked: ['caption', 'focus', 'mood'], before: { caption: '', focus: 'เดิม', mood: '' }, fields: { caption: 'ก', focus: 'ข', mood: 'ค' }, checks: {}, missing: [], message: '', used: ['caption', 'focus'] };
  const data = { caption: 'ก', focus: 'ข แก้แล้ว', mood: 'พิมพ์เอง' };
  assert.deepEqual([aiWritten(data, ai), aiOffered(data, ai)], [['caption'], ['mood']]);
  assert.deepEqual(aiOffered({ focus: 'เดิม' }, { ...ai, used: null }), ['caption', 'focus', 'mood']); // it could not be put in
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

test('a rewrite goes back one step, undoing everything goes back to before the AI', () => {
  const ai = { fields: { hook: 'สอง' }, used: ['hook'], before: { hook: 'หนึ่ง' }, earlier: { hook: { text: 'หนึ่ง', before: 'คน' }, caption: { text: 'แคปชัน', before: '' }, mood: { text: 'สว่าง', before: '' } } };
  const data = { hook: 'สอง', caption: 'แคปชัน', mood: 'คนแก้แล้ว' };
  assert.deepEqual(aiWritten(data, ai), ['hook', 'caption']);
  assert.deepEqual([aiBefore(data, ai, 'hook'), aiBefore(data, ai, 'hook', true), aiBefore(data, ai, 'caption')], ['หนึ่ง', 'คน', '']);
  const back = { ...data, hook: 'หนึ่ง' }; // still the AI's text, so it can go back once more
  assert.deepEqual([aiWritten(back, ai), aiBefore(back, ai, 'hook')], [['hook', 'caption'], 'คน']);
  assert.deepEqual(aiWritten(data, { ...ai, fields: {}, used: null }), ['caption']); // while the next answer is on its way
});

test('the list narrows by brand and by KOL', () => {
  const list = [{ id: 1, brands: ['Laka', 'Dinto'], kol: '@mook' }, { id: 2, brands: ['laka'], kol: '@Bee' }, { id: 3, brands: [], kol: '@mook' }];
  assert.deepEqual(filterChoices(list), { brands: ['Dinto', 'Laka'], kols: ['@Bee', '@mook'], unbranded: true });
  const found = (brand, kol = '') => list.filter((brief) => inFilter(brief, { brand, kol })).map(({ id }) => id);
  assert.deepEqual([found(''), found('Laka'), found('Dinto'), found(noBrand), found('', '@mook'), found('Laka', '@mook'), found('Dinto', '@Bee')], [[1, 2, 3], [1, 2], [1], [3], [1, 3], [1], []]);
});

test('how a KOL comes across is shown topic by topic, however the team wrote it', () => {
  assert.deepEqual(styleLines('วิธีพูด: เร็ว: รัว ๆ\n\n ชอบท้าคนดู \nลงท้าย:'), [['วิธีพูด', 'เร็ว: รัว ๆ'], ['', 'ชอบท้าคนดู'], ['', 'ลงท้าย:']]);
  assert.deepEqual(styleLines(' '), []);
});

test('the PDF holds every field but the money, the KOL link and what stands at its top', () => {
  const keys = parts.flatMap((part) => part.groups.flatMap((group) => group.fields.map((field) => field.key)));
  const top = ['campaign', ...sheet.facts];
  const without = (gone) => JSON.stringify(handoff(Object.fromEntries(keys.filter((key) => key !== gone).map((key) => [key, `<${key}>`]))));
  const all = without();
  for (const key of notInPdf) assert.ok(!all.includes(`<${key}>`), key);
  // A product's description only stands in for selling points that are missing, and the main product for its name.
  for (const [key, stand] of [['product_1_info', 'product_1_selling'], ['product_2_info', 'product_2_selling'], ['main_product', 'product_1_name']]) {
    assert.ok(!all.includes(`<${key}>`), key);
    assert.ok(without(stand).includes(`<${key}>`), key);
  }
  for (const key of keys) if (![...notInPdf, ...top, 'product_1_info', 'product_2_info', 'main_product'].includes(key)) assert.ok(all.includes(`<${key}>`), `${key} ${fieldLabel(key)}`);
});

test('the PDF leaves out what is empty', () => {
  assert.deepEqual(handoff({}), { focus: '', products: [], scenes: [], look: [], post: [] });
  assert.deepEqual(handoff({ scene_1_hook: ' ', scene_3_hook: 'เปิด' }).scenes.map((scene) => scene.title), ['ข้อมูลสินค้า']);
});

test('the PDF is named after the campaign and the KOL', () => {
  assert.equal(pdfName('ลดราคา 11/11: รอบ 2', '@nana'), 'Brief - ลดราคา 11 11 รอบ 2 - @nana');
  assert.equal(pdfName('', 'KOL'), 'Brief - KOL');
});
