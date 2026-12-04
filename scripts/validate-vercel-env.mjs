if (process.env.VERCEL === '1') {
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
}
