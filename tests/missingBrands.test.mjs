import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/home/missingBrands.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { missingBrands } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

const saved_brands = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), url: '' }));
const run = (id, ids, missing_brand_ids, more = {}) => ({
  id, created_at: id, status: 'partial', active: false, missing_brand_ids,
  selection: { brands: ids.map((brand) => ({ id: brand, name: '', url: '' })) }, ...more,
});
const names = (runs) => missingBrands({ runs, saved_brands }).map((group) => [group.runId, group.names]);

test('names the saved brands the newest round did not bring, and skips deleted ones', () => {
  assert.deepEqual(names([run('today', ['a', 'b', 'c', 'gone'], ['b', 'gone'])]), [['today', ['B']]]);
});

test('a later round decides: collected or still running clears the brand, stopped does not', () => {
  const morning = run('morning', ['a', 'b', 'c'], ['b', 'c']);
  assert.deepEqual(names([run('noon', ['b'], []), morning]), [['morning', ['C']]]);
  assert.deepEqual(names([run('noon', ['b', 'c'], ['b', 'c'], { active: true, status: 'running' }), morning]), []);
  assert.deepEqual(names([run('noon', ['b'], ['b'], { status: 'stopped' }), morning]), [['morning', ['B', 'C']]]);
});

test('older servers without the list and rounds without a plan raise nothing', () => {
  assert.deepEqual(names([run('today', ['a'], undefined), run('old', [], [], { selection: null })]), []);
});
