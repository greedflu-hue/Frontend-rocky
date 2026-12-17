import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/runs/scheduleText.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { weekdayText } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

test('names the days of a schedule, counting from Monday', () => {
  assert.equal(weekdayText([0, 1, 2, 3, 4, 5, 6]), 'ทุกวัน');
  assert.equal(weekdayText([0, 1, 2, 3, 4]), 'วันจันทร์–ศุกร์');
  assert.equal(weekdayText([1, 2, 3, 4, 5]), 'วันอังคาร พุธ พฤหัสบดี ศุกร์ เสาร์');
  assert.equal(weekdayText([6]), 'ทุกวันอาทิตย์');
});
