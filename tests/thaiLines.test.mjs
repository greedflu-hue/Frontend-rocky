import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/thaiLines.ts', import.meta.url), 'utf8');
const { fitLines, unbroken } = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
const count = (text) => [...text].length;

test('a line ends between Thai words, never inside a Latin word, a hashtag or before a closing mark', () => {
  assert.deepEqual(unbroken('ลอง SPF50+ (กันแดด) เช้าๆ'), ['ลอง ', 'SPF50+ ', '(กันแดด) ', 'เช้าๆ']);
  assert.equal(unbroken('#กันแดด')[0].startsWith('#ก'), true);
});

test('every line fits, no letter is lost, and each line knows its place in the text', () => {
  const text = 'กันแดดที่ไม่ทิ้งคราบขาวในเช้าที่รีบไปทำงาน\n\nดูที่ https://example.com/a-very-long-address/ แล้วทาซ้ำ';
  const lines = fitLines(text, 16, count);
  for (const line of lines) { assert.ok(count(line.text) <= 16, line.text); assert.ok(text.startsWith(line.text, line.from)); }
  assert.equal(lines.map((line) => line.text).join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
  assert.ok(lines.some((line) => line.text === ''), 'an empty line stays empty');
  assert.ok(lines.every((line) => !/^\p{M}/u.test(line.text)), 'a mark never starts a line');
});
