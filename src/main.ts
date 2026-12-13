import '@fontsource-variable/plus-jakarta-sans';
import '../assets/app.css';
import './portal.css';
import '../assets/qr.js';
import { startDemo } from '../assets/app.js';

function mountEvents(host: HTMLElement, events: UpcomingEvent[]) {
  let disposed = false;
  let unmount: (() => void) | undefined;

  import('./UpcomingEvents').then(({ mountUpcomingEvents }) => {
    if (!disposed) unmount = mountUpcomingEvents(host, events);
  }).catch((error: unknown) => {
    console.warn('Using the built-in event list.', error);
  });

  return () => {
    disposed = true;
    unmount?.();
  };
}

function mountAnimation(host: HTMLElement) {
  let disposed = false;
  let unmount: (() => void) | undefined;
  const connection = (navigator as Navigator & { connection?: { saveData: boolean } }).connection;

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !connection?.saveData) {
    import('./StatusAnimation').then(({ playStatusAnimation }) => {
      if (!disposed) unmount = playStatusAnimation(host);
    }).catch(() => {
      // Keep the static icon when the optional player is unavailable.
    });
  }

  return () => {
    disposed = true;
    unmount?.();
  };
}

startDemo({ mountEvents, mountAnimation });

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // The local demo still runs when service workers are unavailable.
  });
}
