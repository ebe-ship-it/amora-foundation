import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const live = process.argv.includes('--live');
await mkdir('dist/credits', { recursive: true });
await Promise.all([
  ...(!live ? [copyFile('amora-preview.html', 'dist/amora-preview.html')] : []),
  copyFile('vendor/carousel-source/02-21st-smoothui-coverflow/LICENSE.txt', 'dist/credits/smoothui.txt'),
  copyFile('vendor/interaction-library/assets/uiverse/LICENSE.txt', 'dist/credits/uiverse.txt'),
  copyFile('node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE', 'dist/credits/plus-jakarta-sans.txt'),
  copyFile('vendor/motion/LICENSE.txt', 'dist/credits/lottie-assets.txt'),
  copyFile('vendor/carousel-source/01-threeui-gallery/LICENSE.txt', 'dist/credits/threeui-gallery.txt'),
  copyFile('vendor/carousel-source/03-aceternity-photo-stack/LICENSE.txt', 'dist/credits/aceternity.txt'),
  copyFile('vendor/carousel-source/04-gsap-codrops-scroll-carousel/LICENSE.txt', 'dist/credits/codrops.txt'),
  copyFile('vendor/interaction-library/CREDITS.md', 'dist/credits/source-pack.md'),
  copyFile('node_modules/three/LICENSE', 'dist/credits/threejs.txt'),
  copyFile('node_modules/@lottiefiles/dotlottie-web/LICENSE', 'dist/credits/dotlottie-player.txt'),
]);

if (live) {
  await mkdir("dist/ocr", { recursive: true });
  await Promise.all([
    copyFile('assets/jsqr.js', 'dist/assets/jsqr.js'),
    copyFile('assets/jsqr-LICENSE.txt', 'dist/credits/jsqr.txt'),
    copyFile('docs/QR-LICENSE.txt', 'dist/credits/qr.txt'),
    copyFile('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'dist/ocr/eng.traineddata.gz'),
    copyFile('node_modules/tesseract.js/LICENSE.md', 'dist/credits/tesseract-js.txt'),
    copyFile('node_modules/pdfjs-dist/LICENSE', 'dist/credits/pdfjs.txt'),
  ]);
  process.exit(0);
} // Do not ship the standalone demo or its service worker.

const manifest = JSON.parse(await readFile('dist/.vite/manifest.json', 'utf8'));
const shell = new Set(['index.html', 'manifest.webmanifest', 'assets/icon.svg']);
const visited = new Set();

function addShellEntry(key) {
  const entry = manifest[key];
  if (!entry || visited.has(key)) return;
  visited.add(key);
  shell.add(entry.file);
  for (const css of entry.css ?? []) shell.add(css);
  for (const asset of entry.assets ?? []) {
    if (asset.endsWith('.woff2')) shell.add(asset);
  }
  for (const dependency of entry.imports ?? []) addShellEntry(dependency);
}

// The offline shell carries navigation and the welcome carousel. Cinematic,
// WebGL and animation runtimes load on demand and retain their static fallbacks.
addShellEntry('index.html');
addShellEntry('src/UpcomingEvents.tsx');
const paths = [...shell];
const worker = await readFile('scripts/sw.js', 'utf8');
const version = createHash('sha256').update(worker);
for (const path of paths) version.update(await readFile(`dist/${path}`));

await writeFile('dist/sw.js', worker
  .replace("'__AMORA_SHELL_ASSETS__'", JSON.stringify(['./', ...paths]))
  .replace('__AMORA_SHELL_VERSION__', version.digest('hex').slice(0, 12)));
