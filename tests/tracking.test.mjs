import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/tracking/tracking.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { feedbackDue } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

const now = Date.parse('2026-12-15T12:00:00Z');
const post = (changes = {}) => ({
  feedback: [], source_report: null, competitor_baseline: null, created_at: '2026-12-15T11:00:00Z',
  checkpoint: { target_at: '2026-12-15T10:00:00Z', status: 'captured' }, ...changes,
});

test('asks for feedback once the 48-hour checkpoint has passed', () => {
  for (const status of ['captured', 'late', 'missed', 'overdue']) {
    assert.equal(feedbackDue(post({ checkpoint: { target_at: 'x', status } }), now), true, status);
  }
  assert.equal(feedbackDue(post({ checkpoint: { target_at: 'x', status: 'pending' } }), now), false);
  assert.equal(feedbackDue(post({ feedback: [{}] }), now), false);
});

test('uses the added time when the publish time is unknown', () => {
  const checkpoint = { target_at: null, status: 'pending' };
  assert.equal(feedbackDue(post({ checkpoint, created_at: '2026-12-13T12:00:00Z' }), now), true);
  assert.equal(feedbackDue(post({ checkpoint, created_at: '2026-12-13T12:00:01Z' }), now), false);
});

test('skips competitor clips unless they test a report', () => {
  assert.equal(feedbackDue(post({ competitor_baseline: {} }), now), false);
  assert.equal(feedbackDue(post({ competitor_baseline: {}, source_report: {} }), now), true);
});
