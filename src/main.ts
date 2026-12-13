import '@fontsource-variable/plus-jakarta-sans';
import '../assets/app.css';
import './portal.css';
import './phase2.css';
import '../assets/qr.js';
import { startDemo } from '../assets/app.js';
import type { Phase2View } from './Phase2Portal';
import { mountAnimation } from './MotionArt';
import { mountRive } from './RiveArt';

function enhancement(load: () => Promise<(() => void) | undefined>) {
  let disposed = false;
  let unmount: (() => void) | undefined;
  load().then(cleanup => {
    if (disposed) cleanup?.();
    else unmount = cleanup;
  }).catch((error: unknown) => console.warn('Using the built-in controls.', error));
  return () => {
    disposed = true;
    unmount?.();
  };
}

function mountEvents(host: HTMLElement, events: UpcomingEvent[]) {
  return enhancement(async () => {
    const { mountUpcomingEvents } = await import('./UpcomingEvents');
    if (host.isConnected) return mountUpcomingEvents(host, events);
  });
}

function mountPhase2(host: HTMLElement, view: Phase2View) {
  return enhancement(async () => {
    const loaded = await import('./Phase2Portal');
    if (host.isConnected) return loaded.mountPhase2(host, view);
  });
}

function mountUi(host: HTMLElement) {
  return enhancement(async () => {
    const { mountUniverse, mountLegacyControl } = await import('./Universe');
    const variant = host.dataset.uiArt;
    if (host.isConnected && host instanceof HTMLButtonElement && (variant === 'member' || variant === 'primary')) {
      return mountLegacyControl(host, variant);
    }
    if (host.isConnected && (variant === 'bell' || variant === 'toast' || variant === 'downloadLoader')) {
      mountUniverse(host, variant, host.dataset.uiMessage);
      return () => host.shadowRoot?.replaceChildren();
    }
  });
}

if (import.meta.env.DEV && new URLSearchParams(location.search).has('showcase')) {
  import('./Showcase').then(module => module.mountShowcase());
} else {
  startDemo({ mountEvents, mountAnimation, mountPhase2, mountRive, mountUi });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* Online use remains available. */ });
}
