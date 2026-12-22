import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/auth/social.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { socialResult } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('the address only ever picks one of our own messages', () => {
  assert.equal(socialResult(''), null);
  assert.equal(socialResult('?month=2027-01'), null);
  assert.equal(socialResult('?social=requested').ok, true);
  for (const odd of ['<b>x</b>', 'toString', '__proto__']) assert.equal(socialResult('?social=' + encodeURIComponent(odd)).text, socialResult('?social=failed').text);
});

test('every result the API can send has a message', async () => {
  const api = await readFile(new URL('../../backend/library/social.py', import.meta.url), 'utf8').catch(() => null); // the published frontend has no backend beside it
  if (!api) return;
  const sent = [...api.matchAll(/return "([a-z]+)"( if| else|$)/gm)].map((match) => match[1]);
  assert.ok(sent.length >= 5);
  for (const code of [...sent, 'cancelled', 'taken', 'other']) assert.ok(source.includes(`  ${code}: {`), code);
});
