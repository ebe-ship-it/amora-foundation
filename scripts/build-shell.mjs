import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('dist/credits', { recursive: true });
await Promise.all([
  copyFile('amora-preview.html', 'dist/amora-preview.html'),
  copyFile('vendor/carousel-source/02-21st-smoothui-coverflow/LICENSE.txt', 'dist/credits/smoothui.txt'),
  copyFile('vendor/interaction-library/assets/uiverse/LICENSE.txt', 'dist/credits/uiverse.txt'),
  copyFile('node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE', 'dist/credits/plus-jakarta-sans.txt'),
  copyFile('vendor/motion/LICENSE.txt', 'dist/credits/lottie-assets.txt'),
  copyFile('node_modules/@lottiefiles/dotlottie-web/LICENSE', 'dist/credits/dotlottie-player.txt'),
]);

const shellFiles = (await readdir('dist/assets')).filter(name =>
  !name.startsWith('StatusAnimation-') && !/\.(lottie|wasm)$/.test(name));
const paths = [
  'index.html',
  'manifest.webmanifest',
  ...shellFiles.sort().map(name => `assets/${name}`),
];
const worker = await readFile('scripts/sw.js', 'utf8');
const version = createHash('sha256').update(worker);
for (const path of paths) version.update(await readFile(`dist/${path}`));

await writeFile('dist/sw.js', worker
  .replace("'__AMORA_SHELL_ASSETS__'", JSON.stringify(['./', ...paths]))
  .replace('__AMORA_SHELL_VERSION__', version.digest('hex').slice(0, 12)));
