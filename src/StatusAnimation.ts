import { DotLottie } from '@lottiefiles/dotlottie-web';
import wasm from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';
const files = import.meta.glob<string>([
  '../vendor/motion/*.lottie',
  '../vendor/interaction-library/assets/lottiefiles/*.lottie',
], { eager: true, import: 'default', query: '?url&no-inline' });
const sources = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.lottie', ''), url]));
sources.set('verified-payment', sources.get('payment-success')!);

DotLottie.setWasmUrl(wasm);

export function playStatusAnimation(host: HTMLElement) {
  const src = sources.get(host.dataset.animation ?? '');
  if (!src) return;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  host.append(canvas);
  const player = new DotLottie({ canvas, src, autoplay: true, loop: host.dataset.loop === 'true' });

  player.addEventListener('render', () => {
    host.dataset.animationReady = 'true';
  });
  function showFallback() {
    delete host.dataset.animationReady;
    canvas.remove();
  }
  player.addEventListener('loadError', showFallback);
  player.addEventListener('renderError', showFallback);

  return () => {
    player.destroy();
    showFallback();
  };
}
