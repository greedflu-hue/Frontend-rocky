import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/sugar/brandModels.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
const { brandModels, towerModel, towerNames, cubeUnit } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('a cube is a round amount and the tallest tower stays within nine cubes', () => {
  assert.equal(cubeUnit(640000), 100000);
  assert.equal(cubeUnit(900000), 100000);
  assert.equal(cubeUnit(900001), 200000);
  for (const highest of [0.004, 0.9, 18.36, 999, 853100, 7e8]) {
    const cubes = highest / cubeUnit(highest);
    assert.ok(cubes <= 9.0001 && cubes > 3, `${highest}: ${cubes}`);
  }
  assert.equal(cubeUnit(0), 1);
  assert.equal(cubeUnit(-5), 1);
});

test('brands without a model of their own get a stand-in that carries the name', () => {
  assert.equal(towerModel('Round Lab Thailand', 3), 'dokdo');
  assert.equal(towerModel('3CE', 2), 'plain|2|3CE');
  assert.equal(towerModel('A|B', 0), 'plain|0|A B');
  assert.deepEqual(brandModels('3CE'), []);
});

test('tower labels drop the country suffix unless two brands would read the same', () => {
  assert.deepEqual(towerNames(['COSRX Thailand Official', 'Jungsaemmool th', 'SkintificTH', 'Time Phoria', 'Shop']), ['COSRX', 'Jungsaemmool', 'SkintificTH', 'Time Phoria', 'Shop']);
  assert.deepEqual(towerNames(['Torriden', 'Torriden Thailand']), ['Torriden', 'Torriden Thailand']);
});

test('every listed product exists as a model', async () => {
  const models = await readFile(new URL('../src/features/sugar/models.js', import.meta.url), 'utf8');
  for (const [, id] of source.matchAll(/\{ id: '(\w+)'/g)) assert.match(models, new RegExp(`\\b${id}(\\(|:)`), id);
});
