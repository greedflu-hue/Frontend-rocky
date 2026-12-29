import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/tracking/tracking.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { ageText, checkpointProgress, colors, creatorHandle, feedbackDue, followingText, fromSource, growthSpans, hoursText, isPublicInstagram, linkProblem, needsAccount, postTitle, startingClips, toggleClip, viewsAt48Hours } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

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

test('counts only the clips that still get new numbers', () => {
  const clip = (active, status, checkpoint = 'pending') => post({ active, status, checkpoint: { target_at: 'x', status: checkpoint } });
  const live = clip(true, 'tracking'), done = clip(true, 'finished', 'captured'), stopped = clip(false, 'stopped'), missed = clip(true, 'failed', 'missed');
  assert.equal(followingText([live, live]), 'กำลังติดตาม 2 คลิป');
  assert.equal(followingText([live, clip(true, 'failed'), done, stopped, missed]), 'กำลังติดตาม 2 จาก 5 คลิป');
  assert.equal(followingText([done, stopped, missed]), 'ตอนนี้ไม่มีคลิปที่กำลังติดตาม');
});

test('skips competitor clips unless they test a report', () => {
  assert.equal(feedbackDue(post({ competitor_baseline: {} }), now), false);
  assert.equal(feedbackDue(post({ competitor_baseline: {}, source_report: {} }), now), true);
});

test('asks no feedback for a post the system found until the team writes on it', () => {
  assert.equal(feedbackDue(post({ own_page: true, added_by_team: false }), now), false);
  assert.equal(checkpointProgress(post({ added_by_team: false }), now).text, 'ครบ 48 ชั่วโมงแล้ว');
  assert.equal(feedbackDue(post({ own_page: true, added_by_team: true }), now), true);
});

test('splits our pages\' posts from the ones added by hand', () => {
  const picked = (source) => [{ own_page: true }, { own_page: false }].map((item) => fromSource(item, source));
  assert.deepEqual([picked('all'), picked('page'), picked('added')], [[true, true], [true, false], [false, true]]);
});

test('shows the way to the 48-hour checkpoint', () => {
  const at = (target_at, changes = {}) => checkpointProgress(post({ checkpoint: { target_at, status: 'pending' }, ...changes }), now);
  assert.deepEqual(at('2026-12-16T12:00:00Z'), { share: 0.5, text: 'อีก 24 ชั่วโมงครบ 48 ชั่วโมง' });
  assert.equal(at('2026-12-20T12:00:00Z').share, 0);
  assert.deepEqual(at('2026-12-15T12:00:00Z'), { share: 1, text: 'ครบ 48 ชั่วโมงแล้ว' });
  assert.deepEqual(at(null), { share: 0, text: 'ไม่ทราบเวลาโพสต์' });
  assert.equal(checkpointProgress(post(), now).text, 'ครบ 48 ชั่วโมง รอ feedback');
  assert.equal(checkpointProgress(post({ feedback: [{}] }), now).text, 'บันทึก feedback แล้ว');
  for (const changes of [{}, { feedback: [{}] }]) assert.equal(checkpointProgress(post({ checkpoint: { target_at: '2026-12-01T00:00:00Z', status: 'captured' }, ...changes }), now, false).text, 'ครบ 48 ชั่วโมงแล้ว'); // while feedback is not in use
});

test('takes post links of YouTube, Facebook and Instagram', () => {
  for (const good of [
    'https://www.youtube.com/watch?v=vGVhclOqsE0', 'https://www.youtube.com/watch?app=desktop&v=vGVhclOqsE0&t=3', 'https://youtu.be/vGVhclOqsE0?si=x',
    'https://www.youtube.com/shorts/vGVhclOqsE0', 'https://www.facebook.com/reel/1919707905873753', 'https://www.facebook.com/watch/?v=1919707905873753',
    'https://www.facebook.com/1854375026233095/videos/1919707905873753', 'https://www.facebook.com/shugarshugarTH/posts/1851339249870006',
    'https://www.facebook.com/permalink.php?story_fbid=1&id=2', 'https://www.instagram.com/reel/DhCYIMNBP9Q/', 'https://www.instagram.com/shugarshugar.th/p/DhCYIMNBP9Q/?img_index=1',
  ]) assert.equal(linkProblem(good), '', good);
  for (const bad of ['https://www.youtube.com/@Shugarshugarth', 'https://www.facebook.com/shugarshugarTH', 'https://www.instagram.com/shugarshugar.th/']) {
    assert.match(linkProblem(bad), /^ลิงก์ต้องเป็นแบบ/, bad);
  }
  for (const short of ['https://fb.watch/abc/', 'https://www.facebook.com/share/r/abc/']) assert.match(linkProblem(short), /^ลิงก์ย่อ/, short);
  assert.match(linkProblem('https://www.facebook.com/shugarshugarTH/posts/pfbid02abc'), /pfbid/);
  assert.match(linkProblem('https://youtu.be/vGVhclOqsE0', '7512345678901234567'), /ไม่ใช่คลิปที่เลือกไว้/);
});

test('compares clips by their views 48 hours after publishing, not at the end of tracking', () => {
  const at = (hours, views) => ({ checked_at: new Date(Date.parse('2026-12-01T00:00:00Z') + hours * 3600000).toISOString(), views });
  const clip = (...snapshots) => ({ published_at: '2026-12-01T00:00:00Z', snapshots });
  assert.equal(viewsAt48Hours(clip(at(10, 1), at(47.5, 90), at(48.5, 100), at(58, 200))), 100);
  assert.equal(viewsAt48Hours(clip(at(48, 95))), 95);
  assert.equal(viewsAt48Hours(clip(at(432, 900000), at(480, 1000000))), null);
  assert.equal(viewsAt48Hours(clip(at(10, 1))), null);
  assert.equal(viewsAt48Hours({ published_at: null, snapshots: [at(48, 5)] }), null);
  assert.equal(ageText('2026-12-01T00:00:00Z', at(58).checked_at), '58 ชั่วโมงหลังโพสต์');
  assert.equal(ageText('2026-12-01T00:00:00Z', at(480).checked_at), '20 วันหลังโพสต์');
  assert.equal(ageText(null, at(1).checked_at), '');
});

test('asks whose Instagram post it is only when the link does not say', () => {
  assert.equal(needsAccount('https://www.instagram.com/p/DhQn9ZFB2_B/?utm_source=x'), true);
  for (const link of ['https://www.instagram.com/kanin.movie/reel/DhQn9ZFB2_B/', 'https://www.youtube.com/shorts/vGVhclOqsE0', '']) assert.equal(needsAccount(link), false, link);
  const theirs = { platform: 'instagram', url: 'https://www.instagram.com/kanin.movie/p/DhQn9ZFB2_B/' };
  const ours = { platform: 'instagram', url: 'https://www.instagram.com/reel/DhCYIMNBP9Q/' };
  assert.deepEqual([creatorHandle(theirs), isPublicInstagram(theirs)], ['@kanin.movie', true]);
  assert.deepEqual([creatorHandle(ours), isPublicInstagram(ours)], ['', false]);
});

test('names a clip without a title by its creator and the end of its id', () => {
  const clip = { platform: 'tiktok', page_name: '', title: '', url: 'https://www.tiktok.com/@mint/video/7500000000000000012', video_id: '7500000000000000012' };
  assert.equal(postTitle(clip), 'คลิป @mint (…0012)');
  assert.equal(postTitle({ ...clip, title: 'รีวิว' }), 'รีวิว');
  assert.equal(postTitle({ ...clip, platform: 'youtube', url: 'https://www.youtube.com/watch?v=vGVhclOqsE0', video_id: 'vGVhclOqsE0' }), 'คลิป YouTube (…qsE0)');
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
  for (const bad of ['https://www.tiktok.com/@some.one', link.replace('https', 'http'), link.replace('/video/', '/photo/')]) {
    assert.match(linkProblem(bad), /^ลิงก์ต้องเป็นแบบ/, bad);
  }
  for (const other of [link.replace('tiktok.com', 'tiktok.com.evil.co'), 'https://vimeo.com/123456']) {
    assert.match(linkProblem(other), /^ใช้ได้เฉพาะ/, other);
  }
  assert.equal(linkProblem(link, '7512345678901234567'), '');
  assert.match(linkProblem(link, '123456'), /ไม่ใช่คลิปที่เลือกไว้/);
});

test('growth is told only for spans there is data for', () => {
  const start = Date.parse('2026-12-24T00:00:00Z');
  const rounds = (...views) => views.map((value, hour) => ({ checked_at: new Date(start + hour * 3600000 - (hour ? 60000 : 0)).toISOString(), views: value }));
  const told = (...views) => growthSpans(rounds(...views), 'views').map(({ label, from, to }) => `${label} ${from}-${to}`);
  assert.deepEqual([told(), told(5), told(null, 5)], [[], [], []]);
  assert.deepEqual(told(1, 21), ['ตั้งแต่เริ่มเก็บ 1-21']); // the last round is the whole story
  assert.deepEqual(told(1, 21, 42), ['รอบล่าสุด 21-42', 'ตั้งแต่เริ่มเก็บ 1-42']);
  assert.deepEqual(told(1, 2, 3, 4, 5, 6, 7, 8), ['รอบล่าสุด 7-8', '6 ชั่วโมงล่าสุด 2-8', 'ตั้งแต่เริ่มเก็บ 1-8']);
  assert.deepEqual(told(...Array.from({ length: 30 }, (_, hour) => hour)), ['รอบล่าสุด 28-29', '6 ชั่วโมงล่าสุด 23-29', '24 ชั่วโมงล่าสุด 5-29', 'ตั้งแต่เริ่มเก็บ 0-29']);
  assert.deepEqual([hoursText(.5), hoursText(1.02), hoursText(24.4)], ['30 นาที', '1 ชั่วโมง', '24 ชั่วโมง']);
});
