import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/presentation.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { elapsedTime } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('elapsed time reflects the actual submitted timestamp', () => {
  const start = '2026-12-03T04:38:16Z';
  const timestamp = Date.parse(start);
  assert.equal(elapsedTime(start, timestamp + 59000), '59 วินาที');
  assert.equal(elapsedTime(start, timestamp + 61000), '1 นาที 1 วินาที');
  assert.equal(elapsedTime(start, timestamp + 3661000), '1 ชม. 1 นาที 1 วินาที');
  assert.equal(elapsedTime(start, timestamp - 1), 'ตรวจสอบเวลาในเครื่อง');
  assert.equal(elapsedTime('invalid', timestamp), 'ไม่ทราบเวลา');
});
