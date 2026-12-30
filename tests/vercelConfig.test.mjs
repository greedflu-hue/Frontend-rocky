import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfigFromFile } from 'vite';

const validator = fileURLToPath(new URL('../scripts/vercel-build.mjs', import.meta.url));

function validateOrigin(value, cwd, writeOutput = false) {
  const env = { ...process.env, VERCEL: '1' };
  if (value === undefined) delete env.KALOSIGHT_BACKEND_ORIGIN;
  else env.KALOSIGHT_BACKEND_ORIGIN = value;
  return spawnSync(process.execPath, [validator, ...(writeOutput ? ['--write-output'] : [])], { cwd, env, encoding: 'utf8' });
}

test('Vercel output proxies API before static files and SPA fallback', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'kalosight-vercel-'));
  try {
    await mkdir(join(directory, 'dist', 'assets'), { recursive: true });
    await writeFile(join(directory, 'dist', 'index.html'), '<title>Internal tool</title><main>fixture</main>');
    await writeFile(join(directory, 'dist', 'assets', 'app.js'), 'fixture');
    const validation = validateOrigin('https://api.example.test', directory, true);
    assert.equal(validation.status, 0, validation.stderr);
    const output = join(directory, '.vercel', 'output');
    const config = JSON.parse(await readFile(join(output, 'config.json'), 'utf8'));
    assert.equal(config.version, 3);
    const [api, filesystem, brief, fallback] = config.routes;
    assert.equal('/api/auth/session/'.replace(new RegExp(api.src), api.dest), 'https://api.example.test/api/auth/session/');
    assert.deepEqual(filesystem, { handle: 'filesystem' });
    assert.deepEqual(brief, { src: '/brief/.*', dest: '/brief.html' });
    assert.deepEqual(fallback, { src: '/(.*)', dest: '/index.html' });
    assert.equal(api.headers['Cache-Control'], 'private, no-store');
    assert.equal(api.headers['Vercel-CDN-Cache-Control'], 'no-store');
    assert.equal(api.headers['x-vercel-enable-rewrite-caching'], '0');
    assert.equal(await readFile(join(output, 'static', 'index.html'), 'utf8'), '<title>Internal tool</title><main>fixture</main>');
    const shared = await readFile(join(output, 'static', 'brief.html'), 'utf8'); // what a chat app reads of the link sent to a KOL
    assert.match(shared, /<title>บรีฟงานจาก ShugarVibe<\/title>.*og:title.*noindex.*<main>fixture<\/main>/s);
    assert.doesNotMatch(shared, /Internal tool/);
    assert.equal(await readFile(join(output, 'static', 'assets', 'app.js'), 'utf8'), 'fixture');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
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

test('local proxy accepts both backend origin settings and rewrites the host', async () => {
  const previousDev = process.env.KALOSIGHT_DEV_API_ORIGIN;
  const previousTarget = process.env.KALOSIGHT_API_PROXY_TARGET;
  try {
    process.env.KALOSIGHT_API_PROXY_TARGET = 'https://release.example.test';
    process.env.KALOSIGHT_DEV_API_ORIGIN = 'https://override.example.test';
    const configPath = fileURLToPath(new URL('../vite.config.ts', import.meta.url));
    const loadProxy = async () => (await loadConfigFromFile({ command: 'serve', mode: 'development' }, configPath)).config.server.proxy['/api'];
    assert.equal((await loadProxy()).target, 'https://override.example.test');
    delete process.env.KALOSIGHT_DEV_API_ORIGIN;
    const proxy = await loadProxy();
    assert.equal(proxy.target, 'https://release.example.test');
    assert.equal(proxy.changeOrigin, true);
  } finally {
    if (previousDev === undefined) delete process.env.KALOSIGHT_DEV_API_ORIGIN;
    else process.env.KALOSIGHT_DEV_API_ORIGIN = previousDev;
    if (previousTarget === undefined) delete process.env.KALOSIGHT_API_PROXY_TARGET;
    else process.env.KALOSIGHT_API_PROXY_TARGET = previousTarget;
  }
});
