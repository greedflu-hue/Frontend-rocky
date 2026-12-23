import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/api.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { api } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const answer = (body, status = 200) => { globalThis.fetch = async () => new Response(body, { status }); };

test('an answer cut off halfway is a failure, not an empty result', async () => {
  answer('{"brands":[{"brand_na');
  await assert.rejects(api('home/brand-insights/'), /ติดต่อเซิร์ฟเวอร์ไม่ได้/);
});

test('leaving the page while the answer loads stays an abort', async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => { throw new DOMException('left', 'AbortError'); } });
  await assert.rejects(api('home/brand-insights/'), { name: 'AbortError' });
});

test('complete answers, empty deletes and server messages still come through', async () => {
  answer('{"brands":[]}');
  assert.deepEqual(await api('home/brand-insights/'), { brands: [] });
  answer(null, 204);
  assert.equal(await api('x/'), undefined);
  answer('{"detail":"ใส่ชื่อ"}', 400);
  await assert.rejects(api('x/'), /ใส่ชื่อ/);
  answer('<html>bad gateway</html>', 502);
  await assert.rejects(api('x/'), /ติดต่อเซิร์ฟเวอร์ไม่ได้/);
});
