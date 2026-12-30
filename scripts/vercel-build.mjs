import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const writeOutput = process.argv.includes('--write-output');

if (process.env.VERCEL === '1' || writeOutput) {
  const value = process.env.KALOSIGHT_BACKEND_ORIGIN;
  if (!value) {
    throw new Error('Set KALOSIGHT_BACKEND_ORIGIN to the HTTPS origin of the Django API.');
  }

  let backend;
  try {
    backend = new URL(value);
  } catch {
    throw new Error('KALOSIGHT_BACKEND_ORIGIN must be a valid HTTPS origin.');
  }

  if (value.endsWith('/') || backend.protocol !== 'https:' || backend.username || backend.password ||
      backend.pathname !== '/' || backend.search || backend.hash ||
      backend.hostname === 'localhost' || backend.hostname.endsWith('.localhost') ||
      backend.hostname.startsWith('127.') || backend.hostname === '[::1]') {
    throw new Error('KALOSIGHT_BACKEND_ORIGIN must be a non-local HTTPS origin without a path, credentials or trailing slash.');
  }

  if (writeOutput) {
    const output = join(process.cwd(), '.vercel', 'output');
    await mkdir(output, { recursive: true });
    await cp('dist', join(output, 'static'), { recursive: true });
    // Chat apps read the title without running the page, and a KOL must not see the name of our internal tool.
    await writeFile(join(output, 'static', 'brief.html'), (await readFile(join('dist', 'index.html'), 'utf8')).replace(/<title>.*<\/title>/,
      `<title>บรีฟงานจาก ShugarVibe</title>
    <meta property="og:title" content="บรีฟงานจาก ShugarVibe" />
    <meta property="og:description" content="เปิดอ่านรายละเอียดงานได้เลย ไม่ต้องล็อกอิน" />
    <meta name="robots" content="noindex" />`));
    await writeFile(join(output, 'config.json'), JSON.stringify({
      version: 3,
      routes: [
        {
          src: '^/api/(.*)$',
          dest: `${backend.origin}/api/$1`,
          headers: {
            'Cache-Control': 'private, no-store',
            'CDN-Cache-Control': 'no-store',
            'Vercel-CDN-Cache-Control': 'no-store',
            'x-vercel-enable-rewrite-caching': '0',
          },
        },
        { handle: 'filesystem' },
        { src: '/brief/.*', dest: '/brief.html' },
        { src: '/(.*)', dest: '/index.html' },
      ],
    }, null, 2));
  }
}
