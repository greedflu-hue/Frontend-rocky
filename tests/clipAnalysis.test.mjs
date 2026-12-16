import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/clips/clipAnalysis.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { clipAnalysis, themeHookLines, themeIdeaBlocks, splitThemeIdea } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('extracts sections from saved clip analysis without confusing numbered highlight items', () => {
  const report = [
    '1. **สรุปและธีม**', 'สาธิตสินค้า',
    '### 2. Hook (3 วินาทีแรก)', '* **สิ่งที่เห็น:** เริ่มด้วยคำถาม',
    '3. **จุดเด่น 3 ช่วง**', '1. **00:03:** แสดงสินค้า',
    '4. **สิ่งที่อาจดึงคนดู (สมมติฐาน)**', 'เนื้อหากระชับ',
    '5. **ไอเดียต่อยอด**', 'ทดลองสาธิต', '6. ข้อจำกัด', 'ไม่ใช่ไอเดีย',
  ].join('\n');
  assert.deepEqual(clipAnalysis(report), {
    summary: 'สาธิตสินค้า', hook: '• สิ่งที่เห็น: เริ่มด้วยคำถาม',
    highlights: '1. 00:03: แสดงสินค้า', hypothesis: 'เนื้อหากระชับ', idea: 'ทดลองสาธิต',
  });
});

test('does not present unrelated report text as a clip analysis section', () => {
  assert.deepEqual(clipAnalysis('## รายงานอื่น\n1. ข้อมูลการขาย\n123'), {
    summary: '', hook: '', highlights: '', hypothesis: '', idea: '',
  });
});

test('reads unnumbered bold section headings without confusing idea bullets for headings', () => {
  const report = [
    'วิเคราะห์วิดีโอในหัวข้อที่กำหนด:',
    '**สรุปและธีม:**', 'สาธิตสินค้า',
    '**Hook:**', 'เปิดด้วยคำถาม',
    '**จุดเด่น (3 ช่วงพร้อมเวลาและหลักฐาน):**', '1. **00:21-00:25** - แสดงสินค้า',
    '**สิ่งที่อาจดึงคนดู:**', '- การสาธิต',
    '**ไอเดียต่อยอด:**', 'ทดลองรูปแบบนี้', '- **Hook:** เริ่มด้วยปัญหา',
  ].join('\n');
  assert.deepEqual(clipAnalysis(report), {
    summary: 'สาธิตสินค้า', hook: 'เปิดด้วยคำถาม',
    highlights: '1. 00:21-00:25 - แสดงสินค้า', hypothesis: '- การสาธิต',
    idea: 'ทดลองรูปแบบนี้\n- Hook: เริ่มด้วยปัญหา',
  });

});

test('formats saved theme examples without dropping their words', () => {
  assert.deepEqual(themeHookLines('(3 วินาทีแรก): ภาพ: โชว์สินค้า เสียง: แนะนำสินค้า'), [
    '(3 วินาทีแรก):', 'ภาพ: โชว์สินค้า', 'เสียง: แนะนำสินค้า',
  ]);
  assert.deepEqual(themeHookLines('ภาพ/เสียง: เปิดกล่องสินค้า'), ['ภาพ/เสียง: เปิดกล่องสินค้า']);
  assert.deepEqual(themeIdeaBlocks('โครงสร้างที่ใช้: เปิดคลิป -> สาธิตสินค้า -> สรุปผล\nไอเดียคลิปใหม่: ตัวอย่าง'), [
    { kind: 'steps', label: 'โครงสร้างที่ใช้:', steps: ['เปิดคลิป', 'สาธิตสินค้า', 'สรุปผล'] },
    { kind: 'text', text: 'ไอเดียคลิปใหม่: ตัวอย่าง' },
  ]);
  assert.deepEqual(themeIdeaBlocks('โครงสร้าง: เปิดคลิป ->'), [{ kind: 'text', text: 'โครงสร้าง: เปิดคลิป ->' }]);
});

test('separates explicitly labeled clip ideas without guessing unlabeled text', () => {
  assert.deepEqual(splitThemeIdea('โครงสร้าง: สาธิตสินค้า\nไอเดียคลิปใหม่: รีวิวเซรั่ม'), {
    advice: 'โครงสร้าง: สาธิตสินค้า', newClipIdea: 'ไอเดียคลิปใหม่: รีวิวเซรั่ม',
  });
  assert.deepEqual(splitThemeIdea('โครงสร้าง: สาธิตสินค้า\nตัวอย่างประยุกต์: รีวิวลิป'), {
    advice: 'โครงสร้าง: สาธิตสินค้า', newClipIdea: 'ตัวอย่างประยุกต์: รีวิวลิป',
  });
  assert.deepEqual(splitThemeIdea('ทดลองทำคลิปรีวิว\nไอเดียคลิปใหม่:'), {
    advice: 'ทดลองทำคลิปรีวิว\nไอเดียคลิปใหม่:', newClipIdea: '',
  });
});

test('splitThemeIdea also recognises the "ตัวอย่างคลิปใหม่" label used in real reports', () => {
  assert.deepEqual(splitThemeIdea('ใช้โครงสร้างเดียวกัน\nตัวอย่างคลิปใหม่: POV กู้ผมพัง'), {
    advice: 'ใช้โครงสร้างเดียวกัน', newClipIdea: 'ตัวอย่างคลิปใหม่: POV กู้ผมพัง',
  });
});

test('a time range in a heading is not mistaken for its text', () => {
  assert.equal(clipAnalysis('## 2. Hook (0:00 - 0:03)\n* เปิดด้วยราคา').hook, '• เปิดด้วยราคา');
  assert.equal(clipAnalysis('2. Hook (0:00 - 0:03): เปิดด้วยราคา').hook, 'เปิดด้วยราคา');
  assert.equal(clipAnalysis('**Hook (0:00 - 0:03)**\nเปิดด้วยราคา').hook, 'เปิดด้วยราคา');
});
