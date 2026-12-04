import assert from 'node:assert/strict';
import test from 'node:test';
import { deploymentEnv, routes } from '@vercel/config/v1';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const validator = fileURLToPath(new URL('../scripts/validate-vercel-env.mjs', import.meta.url));

function validateOrigin(value) {
  const env = { ...process.env, VERCEL: '1' };
  if (value === undefined) delete env.KALOSIGHT_BACKEND_ORIGIN;
  else env.KALOSIGHT_BACKEND_ORIGIN = value;
  return spawnSync(process.execPath, [validator], { env, encoding: 'utf8' });
}

test('Vercel routes API requests using the deployment-scoped origin before SPA fallback', () => {
  const validation = validateOrigin('https://api.example.test');
  assert.equal(validation.status, 0, validation.stderr);
  assert.equal(config.framework, 'vite');
  assert.equal(config.buildCommand, 'npm run build');
  assert.equal(config.outputDirectory, 'dist');
  assert.deepEqual(config.rewrites, [
    routes.rewrite('/api/:path*', `${deploymentEnv('KALOSIGHT_BACKEND_ORIGIN')}/api/:path*`),
    { source: '/(.*)', destination: '/index.html' },
  ]);
  const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]));
  assert.equal(config.headers[0].source, '/api/:path*');
  assert.equal(headers['Cache-Control'], 'private, no-store');
  assert.equal(headers['Vercel-CDN-Cache-Control'], 'no-store');
  assert.equal(headers['x-vercel-enable-rewrite-caching'], '0');
});

test('Vercel builds reject absent, local or unsafe backend origins', () => {
  for (const value of [
    undefined, 'not-a-url', 'http://api.example.test', 'https://api.example.test/', 'https://localhost:8000',
    'https://127.0.0.1:8000', 'https://[::1]:8000', 'https://api.example.test/api',
    'https://user:password@api.example.test', 'https://api.example.test/?token=example',
  ]) {
    const validation = validateOrigin(value);
    assert.equal(validation.status, 1);
    assert.match(validation.stderr, /KALOSIGHT_BACKEND_ORIGIN/);
  }
});
