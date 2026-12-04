import assert from 'node:assert/strict';
import test from 'node:test';
import { deploymentEnv, routes } from '@vercel/config/v1';

let sequence = 0;
async function loadConfig(value) {
  if (value === undefined) delete process.env.KALOSIGHT_BACKEND_ORIGIN;
  else process.env.KALOSIGHT_BACKEND_ORIGIN = value;
  return import(`../vercel.mjs?test=${sequence++}`);
}

test('Vercel routes API requests using the deployment-scoped origin before SPA fallback', async () => {
  const { config } = await loadConfig('https://api.example.test');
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

test('Vercel configuration rejects absent, local or unsafe backend origins', async () => {
  for (const value of [
    undefined, 'not-a-url', 'http://api.example.test', 'https://api.example.test/', 'https://localhost:8000',
    'https://127.0.0.1:8000', 'https://[::1]:8000', 'https://api.example.test/api',
    'https://user:password@api.example.test', 'https://api.example.test/?token=example',
  ]) {
    await assert.rejects(loadConfig(value), /KALOSIGHT_BACKEND_ORIGIN/);
  }
});
