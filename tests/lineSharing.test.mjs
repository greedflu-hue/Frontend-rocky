import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/brand-summary/lineSharing.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { forwardLineCard, lineShareToken } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled).toString('base64')
);

test('share token survives both direct entry and the LIFF primary redirect without changing the URL', () => {
  assert.equal(lineShareToken('?token=signed%3Atoken'), 'signed:token');
  assert.equal(lineShareToken('?liff.state=%3Ftoken%3Dsigned%253Atoken'), 'signed:token');
  assert.equal(lineShareToken('?liff.state=%2F%3Ftoken%3Dsigned%253Atoken'), 'signed:token');
  for (const search of ['', '?report=123', '?token=' + 'x'.repeat(2049)]) assert.throws(() => lineShareToken(search));
});

test('forwarding sends the actual Flex once, permits group selection and distinguishes cancellation', async () => {
  const message = { type: 'flex', altText: 'Actual saved report', contents: { type: 'bubble' } };
  const calls = [];
  let result = { status: 'success' };
  const client = {
    isLoggedIn: () => true,
    isApiAvailable: (name) => name === 'shareTargetPicker',
    shareTargetPicker: async (...args) => { calls.push(args); return result; },
  };
  assert.equal(await forwardLineCard(client, message), 'sent');
  assert.deepEqual(calls, [[[message], { isMultiple: true }]]);
  result = undefined;
  assert.equal(await forwardLineCard(client, message), 'cancelled');
});

test('unavailable login/API and SDK errors never trigger a fallback send or automatic retry', async () => {
  let calls = 0;
  const client = {
    isLoggedIn: () => false, isApiAvailable: () => true,
    shareTargetPicker: async () => { calls++; throw new Error('SDK rejected'); },
  };
  await assert.rejects(forwardLineCard(client, {}), /เข้าสู่ระบบ/);
  client.isLoggedIn = () => true; client.isApiAvailable = () => false;
  await assert.rejects(forwardLineCard(client, {}), /อุปกรณ์/);
  assert.equal(calls, 0);
  client.isApiAvailable = () => true;
  await assert.rejects(forwardLineCard(client, {}), /SDK rejected/);
  assert.equal(calls, 1);
});
