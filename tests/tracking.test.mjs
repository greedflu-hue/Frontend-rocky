import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/tracking/tracking.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { checkpointProgress, colors, feedbackDue, linkProblem, postTitle, startingClips, toggleClip } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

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

test('shows the way to the 48-hour checkpoint', () => {
  const at = (target_at, changes = {}) => checkpointProgress(post({ checkpoint: { target_at, status: 'pending' }, ...changes }), now);
  assert.deepEqual(at('2026-12-16T12:00:00Z'), { share: 0.5, text: 'อีก 24 ชั่วโมงครบ 48 ชั่วโมง' });
  assert.equal(at('2026-12-20T12:00:00Z').share, 0);
  assert.deepEqual(at('2026-12-15T12:00:00Z'), { share: 1, text: 'ครบ 48 ชั่วโมงแล้ว' });
  assert.deepEqual(at(null), { share: 0, text: 'ไม่ทราบเวลาโพสต์' });
  assert.equal(checkpointProgress(post(), now).text, 'ครบ 48 ชั่วโมง รอ feedback');
  assert.equal(checkpointProgress(post({ feedback: [{}] }), now).text, 'บันทึก feedback แล้ว');
});

test('names a clip without a title by its creator and the end of its id', () => {
  const clip = { title: '', url: 'https://www.tiktok.com/@mint/video/7500000000000000012', video_id: '7500000000000000012' };
  assert.equal(postTitle(clip), 'คลิป @mint (…0012)');
  assert.equal(postTitle({ ...clip, title: 'รีวิว' }), 'รีวิว');
});

test('compares the clip the user came from first, then only clips with figures', () => {
  const clips = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id, snapshots: id === 2 ? [] : [{ views: id }] }));
  assert.deepEqual(startingClips(clips), [1, 3, 4, 5, 6]);
  assert.deepEqual(startingClips(clips, 2), [2, 1, 3, 4, 5]);
  assert.deepEqual(startingClips(clips.slice(0, 1)), [1, null, null, null, null]);
});

test('keeps the colours of the other clips when one is taken off or added', () => {
  assert.equal(new Set(colors).size, colors.length);
  assert.deepEqual(toggleClip([1, 2, 3, null, null], 2), [1, null, 3, null, null]);
  assert.deepEqual(toggleClip([1, null, 3, null, null], 9), [1, 9, 3, null, null]);
  assert.deepEqual(toggleClip([1, 2, 3, 4, 5], 9), [1, 2, 3, 4, 5]);
});

test('says what is wrong with a clip link before it is sent', () => {
  const link = 'https://www.tiktok.com/@some.one/video/7512345678901234567';
  for (const good of [link, ` ${link} `, `${link}/`, `${link}?is_from_webapp=1`, link.replace('www.', 'm.'), link.replace('www.', '')]) {
    assert.equal(linkProblem(good), '', good);
  }
  assert.match(linkProblem('  '), /^วางลิงก์/);
  assert.match(linkProblem('https://vt.tiktok.com/ZSabc/'), /^ลิงก์ย่อ/);
  for (const bad of ['https://www.tiktok.com/@some.one', link.replace('https', 'http'), link.replace('tiktok.com', 'tiktok.com.evil.co'), link.replace('/video/', '/photo/')]) {
    assert.match(linkProblem(bad), /^ลิงก์ต้องเป็นแบบ/, bad);
  }
  assert.equal(linkProblem(link, '7512345678901234567'), '');
  assert.match(linkProblem(link, '123456'), /ไม่ใช่คลิปที่เลือกไว้/);
});
