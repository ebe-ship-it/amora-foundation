import { DotLottie } from '@lottiefiles/dotlottie-web';
import wasm from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';
import emptyNotifications from '../vendor/interaction-library/assets/lottiefiles/empty-notifications.lottie?url&no-inline';
import verifiedPayment from '../vendor/motion/payment-success.lottie?url&no-inline';

const sources = new Map([
  ['empty-notifications', emptyNotifications],
  ['verified-payment', verifiedPayment],
]);

DotLottie.setWasmUrl(wasm);

export function playStatusAnimation(host: HTMLElement) {
  const src = sources.get(host.dataset.animation ?? '');
  if (!src) return;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  host.append(canvas);
  const player = new DotLottie({ canvas, src, autoplay: true, loop: false });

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
