import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/brand-summary/homeInsightStatus.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { homeInsightSource, homeInsightStatus } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('distinguishes queued, failed, and complete jobs', () => {
  assert.equal(homeInsightStatus('queued'), 'รอคิว worker');
  assert.equal(homeInsightStatus('failed'), 'สรุปไม่สำเร็จ');
  assert.equal(homeInsightStatus('complete'), 'สรุปสำเร็จ');
  assert.equal(homeInsightStatus('unexpected'), 'unexpected');
});

test('identifies existing sources without implying missing content exists', () => {
  assert.equal(homeInsightSource('ข้อความ', 'ย่อจากรายงานแบรนด์'), 'ข้อมูลเดิม · ย่อจากรายงานแบรนด์');
  assert.equal(homeInsightSource('ข้อความ', 'ตัวอย่างจากบทวิเคราะห์คลิป'), 'ข้อมูลเดิม · ตัวอย่างจากบทวิเคราะห์คลิป');
  assert.equal(homeInsightSource('ข้อความ', 'สรุปสั้นจาก AI'), 'สรุปสั้นจาก AI');
  assert.equal(homeInsightSource('', 'ตัวอย่างจากบทวิเคราะห์คลิป'), 'ยังไม่มีสรุปที่แสดง');
  assert.equal(homeInsightSource('ข้อความ', 'แหล่งอื่น'), 'แหล่งอื่น');
});
