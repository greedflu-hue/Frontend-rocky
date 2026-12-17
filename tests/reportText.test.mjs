import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/brand-summary/reportText.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { readableReport, reportContent, reportExcerpt, reportRecommendations, lineDraft, lineCopyText, comparisonShareUrl, lineFlexMessage, selectedReportIds } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64')
);

test('sharing uses the saved overview, preserving evidence without inventing comparisons', () => {
  const report = '```markdown\n## สรุปภาพรวม\n**Brand A** มียอดวิว [2.5K](https://example.com) และคลิป <30 วินาที\n\n## ข้อเสนอแนะ\nห้ามยกส่วนนี้เป็นข้อสรุป\n```';
  assert.match(reportContent(report), /^## สรุปภาพรวม/);
  assert.equal(reportExcerpt(report), 'Brand A มียอดวิว 2.5K และคลิป <30 วินาที');
});
test('reports on screen show plain words instead of our data field names', () => {
  assert.equal(readableReport('จากข้อมูลใน `field_values` (หรือ `title`) พบคลิป'), 'จากข้อมูลใน ข้อมูลของคลิป (หรือ `title`) พบคลิป');
  assert.equal(readableReport('ช่วงเวลา (`selection_date_range`) ตั้งแต่ 1 พ.ย. (ตาม selection_date_range)'), 'ช่วงเวลา ตั้งแต่ 1 พ.ย.');
  assert.equal(readableReport('วันบันทึก (run.created_at: 15/12/2026)'), 'วันบันทึก (วันที่ดึงข้อมูล: 15/12/2026)');
  assert.equal(readableReport('มี sales_per_1000_views สูงสุด'), 'มี ยอดขายต่อ 1,000 วิว สูงสุด');
  assert.equal(readableReport('clip_rank 1 ของ @clip_rank และ dada_riview'), 'Clip Rank 1 ของ @clip_rank และ dada_riview');
});
test('home highlights read recommendation titles and the change line from the saved report layout', () => {
  const report = [
    '## สรุปภาพรวม', 'ข้อความ', '## ข้อเสนอแนะและแผนทดลอง', '',
    '### ข้อเสนอแนะที่ 1: เพิ่มปุ่มกระตุ้นการซื้อ (CTA)',
    '* **หลักฐาน:** Brand ID 16 Clip Rank 3',
    '* **สิ่งที่จะเปลี่ยน:** ทดลองใส่ป้ายราคาในวินาทีที่ **15**',
    '### ข้อเสนอแนะที่ 2: วางกลยุทธ์เซ็ต', '* **สิ่งที่จะเปลี่ยน:** ' + 'ก'.repeat(200),
    '### ข้อเสนอแนะที่ 3: ขยาย Q&A', '### ข้อเสนอแนะที่ 4: ไม่แสดง',
    '## หลักฐานและข้อจำกัด', '### ข้อเสนอแนะที่ 5: อยู่นอกส่วนนี้',
  ].join('\n');
  const items = reportRecommendations(report);
  assert.deepEqual(items.map((item) => item.title), ['เพิ่มปุ่มกระตุ้นการซื้อ (CTA)', 'วางกลยุทธ์เซ็ต', 'ขยาย Q&A']);
  assert.equal(items[0].change, 'ทดลองใส่ป้ายราคาในวินาทีที่ 15');
  assert.equal(Array.from(items[1].change).length, 141);
  assert.equal(items[2].change, '');
  assert.deepEqual(reportRecommendations('## สรุปภาพรวม\nไม่มีหัวข้อข้อเสนอแนะ'), []);
  assert.deepEqual(reportRecommendations('## ข้อเสนอแนะ\n1. **ข้อเดียว**'), []);
});

test('excerpts keep snake_case field names but still drop emphasis underscores', () => {
  assert.equal(
    reportExcerpt('## สรุปภาพรวม\nช่วง selection_date_range คือ _ข้อมูลเดือนนี้_ และ __สำคัญ__'),
    'ช่วง selection_date_range คือ ข้อมูลเดือนนี้ และ สำคัญ',
  );
});

test('long excerpts are bounded without breaking emoji and empty overviews are explicit', () => {
  const excerpt = reportExcerpt('## สรุปภาพรวม\n' + '😀'.repeat(250));
  assert.equal(Array.from(excerpt).length, 201);
  assert.equal(excerpt, '😀'.repeat(200) + '…');
  assert.match(reportExcerpt('## สรุปภาพรวม\n\n## ข้อเสนอแนะ\nข้อมูลอื่น'), /ไม่พบข้อความย่อ/);
});

test('LINE draft shares the same teaser and idea as the preview, with a safe report link', () => {
  const report = [
    '## สรุปภาพรวม', 'ภาพรวมเดิม',
    '## ข้อเสนอแนะและแผนทดลอง', '### ข้อเสนอแนะที่ 1: ไอเดีย',
    '* **สิ่งที่จะเปลี่ยน:** ทดลองถามคำถามในช่วงต้นคลิป',
    '## ข้อความชวนอ่านสำหรับ LINE', '**คลิปเด่น** มีแนวทางให้ทีมลองต่อ',
  ].join('\n');
  const draft = lineDraft(report, ['Alpha', 'Beta', 'Gamma', 'Delta'], '1–30 พ.ย.');
  assert.equal(draft.title, 'ส่องคลิปและไอเดีย · Alpha · Beta · Gamma +1 แบรนด์');
  assert.equal(draft.teaser, 'คลิปเด่น มีแนวทางให้ทีมลองต่อ');
  assert.equal(draft.idea, 'ทดลองถามคำถามในช่วงต้นคลิป');
  const copy = lineCopyText(draft, 'https://example.com/brand-comparisons?report=123');
  assert.ok(copy.includes(draft.title) && copy.includes(draft.period) && copy.includes(draft.teaser) && copy.includes(draft.idea));
  assert.match(copy, /ต้องลงชื่อเข้าใช้/);
  assert.match(lineCopyText(draft), /ยังไม่แนบลิงก์/);
});

test('LINE draft works with older reports and bounds long teasers without inventing content', () => {
  const legacy = lineDraft('## สรุปภาพรวม\n' + '😀'.repeat(200), ['Alpha']);
  assert.equal(legacy.teaser, '😀'.repeat(150) + '…');
  assert.match(lineCopyText(legacy), /ไม่ระบุช่วงข้อมูล/);
  assert.equal(legacy.idea, '');
  const blank = lineDraft('## สรุปภาพรวม\n\n## ข้อความชวนอ่านสำหรับ LINE\n', []);
  assert.match(blank.teaser, /ไม่พบข้อความย่อ/);
});

test('new report LINE text uses the saved numeric teaser and link', () => {
  const report = [
    '## สรุป 3 บรรทัด', '- เจออะไร: มีข้อมูล', '- แปลว่าอะไร: น่าทดลอง', '- ให้ทำอะไรสัปดาห์หน้า: ทดลอง',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Alpha มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Alpha'], '1–30 พ.ย.');
  assert.equal(draft.teaser, 'คลิปของ Alpha มีรายได้ 500 บาทต่อ 1,000 วิว');
  assert.equal(draft.idea, '');
  assert.match(lineCopyText(draft, 'https://example.com/brand-comparisons?report=123'), /500 บาทต่อ 1,000 วิว/);
  assert.match(lineCopyText(draft, 'https://example.com/brand-comparisons?report=123'), /https:\/\/example.com\/brand-comparisons/);
});

test('new report card selects the observation and idea for the same highlighted clip', () => {
  const report = [
    '## สรุป 3 บรรทัด', '- เจออะไร: คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
    '## คลิปเด่นของแต่ละแบรนด์', '### Brand ID 1 — Alpha',
    '| 1 | [Other](/clips/1) (Rank ต้นทาง 1) | 2026-11-01 | 100 | 500 | 50 | - | Wrong reason | Wrong idea |',
    '### Brand ID 2 — Beta',
    '| 1 | [Right](/clips/2) (Rank ต้นทาง 4) | 2026-11-01 | 100 | 500 | 50 | - | อาจเด่นเพราะเน้นความคุ้มค่า | ทดลองเปิดด้วยข้อเสนอ |',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Alpha', 'Beta']);
  assert.equal(draft.reason, 'อาจเด่นเพราะเน้นความคุ้มค่า');
  assert.equal(draft.idea, 'ทดลองเปิดด้วยข้อเสนอ');
  const text = lineCopyText(draft, 'https://example.com');
  assert.match(text, /ทำไมอาจเด่น: อาจเด่นเพราะเน้นความคุ้มค่า/);
  assert.match(text, /ลองกับทีม: ทดลองเปิดด้วยข้อเสนอ/);
  const message = lineFlexMessage(draft, 'https://example.com');
  assert.ok(message.contents.body.contents.some((item) => item.text === 'ทำไมอาจเด่น: อาจเด่นเพราะเน้นความคุ้มค่า'));
  assert.ok(message.contents.body.contents.some((item) => item.text === 'ลองกับทีม: ทดลองเปิดด้วยข้อเสนอ'));
});

test('new report card does not invent an idea when the matching clip has no analysis', () => {
  const report = [
    '## สรุป 3 บรรทัด', '- เจออะไร: คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
    '## คลิปเด่นของแต่ละแบรนด์', '### Brand ID 2 — Beta',
    '| 1 | [Right](/clips/2) (Rank ต้นทาง 4) | 2026-11-01 | 100 | 500 | 50 | - | ไม่มีบทวิเคราะห์คลิปสำหรับตั้งสมมติฐาน | ไอเดียที่ไม่มีหลักฐาน |',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Beta']);
  assert.equal(draft.idea, '');
  assert.doesNotMatch(JSON.stringify(lineFlexMessage(draft, 'https://example.com')), /ไอเดียที่ไม่มีหลักฐาน/);
});

test('new report card explicitly omits insight if the highlighted clip cannot be matched', () => {
  const report = [
    '## สรุป 3 บรรทัด', '- เจออะไร: คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
    '## คลิปเด่นของแต่ละแบรนด์', '### Brand ID 2 — Beta',
    '| 1 | [Other](/clips/2) (Rank ต้นทาง 4) | 2026-11-01 | 100 | 499 | 50 | - | Wrong reason | Wrong idea |',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Beta']);
  assert.match(draft.reason, /ไม่พบข้อสังเกต/);
  assert.equal(draft.idea, '');
});

test('new report card does not guess when multiple clips have the same displayed rate', () => {
  const report = [
    '## สรุป 3 บรรทัด', '## คลิปเด่นของแต่ละแบรนด์', '### Brand ID 2 — Beta',
    '| 1 | [First](/clips/2) | 2026-11-01 | 100 | 500 | 50 | - | First reason | First idea |',
    '| 2 | [Second](/clips/3) | 2026-11-01 | 100 | 500 | 50 | - | Second reason | Second idea |',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Beta มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Beta']);
  assert.match(draft.reason, /ไม่พบข้อสังเกต/);
  assert.equal(draft.idea, '');
});

test('new report card matches brand heading after markdown formatting', () => {
  const report = [
    '## สรุป 3 บรรทัด', '## คลิปเด่นของแต่ละแบรนด์', '### Brand ID 2 — Brand _Beta_ \\| X',
    '| 1 | [Clip](/clips/2) | 2026-11-01 | 100 | 500 | 50 | - | Reason | Idea |',
    '## ข้อความชวนอ่านสำหรับ LINE', 'คลิปของ Brand _Beta_ \\| X มีรายได้ 500 บาทต่อ 1,000 วิว',
  ].join('\n');
  const draft = lineDraft(report, ['Brand Beta']);
  assert.equal(draft.reason, 'Reason');
  assert.equal(draft.idea, 'Idea');
});

test('Flex bubble uses the reviewed report draft and links to the same saved report', () => {
  const report = [
    '## สรุปภาพรวม', 'ภาพรวม',
    '## ข้อเสนอแนะและแผนทดลอง', '### ข้อเสนอแนะที่ 1: ไอเดีย',
    '* **สิ่งที่จะเปลี่ยน:** ทดลองถามคำถาม',
    '## ข้อความชวนอ่านสำหรับ LINE', '**คลิปเด่น** มีแนวทางให้ทีมลองต่อ',
  ].join('\n');
  const draft = lineDraft(report, ['Alpha', 'Beta'], '1–30 พ.ย.');
  const url = comparisonShareUrl('https://example.com', 'report-123');
  const message = lineFlexMessage(draft, url);
  assert.equal(message.type, 'flex');
  assert.equal(message.contents.type, 'bubble');
  const texts = message.contents.body.contents.map((item) => item.text);
  assert.ok(texts.includes(draft.title));
  assert.ok(texts.includes(draft.teaser));
  assert.ok(message.contents.header.contents.some((item) => item.text === draft.period));
  assert.ok(texts.includes(`ลองกับทีม: ${draft.idea}`));
  assert.ok(message.contents.footer.contents.some((item) => item.text?.includes('เข้าสู่ระบบ')));
  assert.deepEqual(message.contents.footer.contents[0].action, {
    type: 'uri', label: draft.action, uri: 'https://example.com/brand-comparisons?report=report-123',
  });
  assert.equal(message.altText, `${draft.title} · ${draft.teaser}`);
});

test('Flex card handles missing ideas and limits long alt text without splitting emoji', () => {
  const draft = lineDraft('## สรุป 3 บรรทัด\n' + '😀'.repeat(500), []);
  const message = lineFlexMessage({ ...draft, title: '😀'.repeat(400) }, 'https://example.com');
  assert.equal(message.altText.length, 400);
  assert.equal(message.altText, '😀'.repeat(200));
  assert.ok(!message.contents.body.contents.some((item) => item.text.startsWith('ลองกับทีม:')));
});

test('share links omit local and insecure origins and encode report IDs', () => {
  for (const origin of ['http://example.com', 'https://localhost', 'https://127.0.0.1', 'https://[::1]']) {
    assert.equal(comparisonShareUrl(origin, 'id'), undefined);
  }
  assert.equal(comparisonShareUrl('https://example.com', 'a & b'), 'https://example.com/brand-comparisons?report=a+%26+b');
});

test('report deep links reject malformed, duplicate or oversized selections', () => {
  assert.deepEqual(selectedReportIds(null), []);
  assert.deepEqual(selectedReportIds('3,1,24'), [3, 1, 24]);
  for (const value of ['', '0', '-1', '1,1', '1.2', '1e2', '9007199254740992', '1,<script>', Array.from({ length: 51 }, (_, i) => i + 1).join(',')]) {
    assert.throws(() => selectedReportIds(value));
  }
});

test('comparison links allow flexible counts without relaxing ID validation or saved-report limits', () => {
  const ids = Array.from({ length: 60 }, (_, i) => i + 1);
  assert.deepEqual(selectedReportIds(ids.join(','), null), ids);
  assert.throws(() => selectedReportIds(ids.join(',')));
  for (const value of ['', '0', '-1', '1,1', '1.2', '1e2', '9007199254740992', '1,<script>']) {
    assert.throws(() => selectedReportIds(value, null));
  }
});
