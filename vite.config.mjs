import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const entries = Object.fromEntries(['index', 'recap'].map(name => [
  name, fileURLToPath(new URL(`./${name}.html`, import.meta.url)),
]));

export default defineConfig(({mode}) => {
  if (process.env.CF_PAGES === '1' && mode !== 'live') {
    throw new Error('Cloudflare deployment is blocked for the demonstration. Use npm run build:live for the production portal.');
  }
  return {
    base: mode === 'live' ? '/' : './',
    plugins: [tailwindcss()],
    build: { manifest: true, rollupOptions: { input: entries } },
  };
});
