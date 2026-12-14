import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'KALOSIGHT_');
  const proxy = {
    '/api': {
      target: env.KALOSIGHT_DEV_API_ORIGIN || env.KALOSIGHT_API_PROXY_TARGET || 'http://127.0.0.1:8000',
      changeOrigin: true,
    },
  };

  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
  };
});
