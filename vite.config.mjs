import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const entries = Object.fromEntries(['index', 'recap'].map(name => [
  name, fileURLToPath(new URL(`./${name}.html`, import.meta.url)),
]));

// The registered source stays byte-for-byte unchanged. For the active
// variant's sandboxed document, resolve the same runtime libraries locally.
// The publisher isolates the cloth stage and hides the surrounding demo UI.
const localWovenRuntime = {
  name: 'amora-local-woven-runtime',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('/threeui-woven-cloth/src/shaders/neuform-isolated/sources/lumina-weavers-cloth.html?raw')) return;
    const source = await readFile(id.slice(0, -4), 'utf8');
    return `
      import three from '/node_modules/three/build/three.min.js?url&no-inline';
      import gsap from '/node_modules/gsap/dist/gsap.min.js?url&no-inline';
      import scroll from '/node_modules/gsap/dist/ScrollTrigger.min.js?url&no-inline';
      import styles from '/src/gallery/woven-utilities.css?inline';
      const url = path => new URL(path, location.href).href;
      export default ${JSON.stringify(source)}
        .replace('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js', url(three))
        .replace('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js', url(gsap))
        .replace('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/ScrollTrigger.min.js', url(scroll))
        .replace('<script src="https://cdn.tailwindcss.com"></script>', '<style>' + styles + '</style>')
        .replace('<script src="https://code.iconify.design/iconify-icon/1.0.7/iconify-icon.min.js"></script>', '')
        .replace(/https:\\/\\/[^'"]+\\/fa51902b-c2a4-4c33-a96e-a8f1ef67edc6_1600w\\.jpg/, 'data:,')
        .replace('<head>', ${JSON.stringify("<head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline' ")} + location.origin + ${JSON.stringify("; style-src 'unsafe-inline'; img-src data: ")} + location.origin + '\">');
    `;
  },
};

export default defineConfig(({mode}) => {
  if (process.env.CF_PAGES === '1' && mode !== 'live') {
    throw new Error('Cloudflare deployment is blocked for the demonstration. Use npm run build:live for the read-only launch mode.');
  }
  return {
    base: './',
    plugins: [localWovenRuntime, tailwindcss()],
    build: { manifest: true, rollupOptions: { input: mode === 'live' ? { index: entries.index } : entries } },
  };
});
