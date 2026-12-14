import { makeApi } from './live/api.mjs';
import { mountPortal } from './live/portal.mjs';
import { mountAnimation } from './MotionArt';
import { mountRive } from './RiveArt';
import './live/live.css';
import './live/pack-controls.css';
import './live/editorial.css';
import './live/home-reference.css';
import './live/ui/tokens.css';
import './live/ui/components.css';
import './live/ui/shell.css';
import './live/ui/public.css';
import './live/ui/member.css';
import './live/ui/treasury.css';
import './live/ui/staff.css';
import './live/ui/admin.css';

export function mountLiveLaunch(host: HTMLElement) {
  try {
    const api = makeApi();
    // A production session must never start the local demo or reuse its cache.
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistrations().then(async registrations => {
      for (const registration of registrations) if (registration.scope === new URL('./',location.href).href && registration.active?.scriptURL === new URL('./sw.js',location.href).href) await registration.unregister();
    }).catch(() => {});
    if ('caches' in window) void caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('amora-demo-shell-')).map(key=>caches.delete(key)))).catch(()=>{});
    mountPortal(host, api, {
      publicContact: import.meta.env.VITE_AMORA_PUBLIC_ADMIN_PHONE_E164,
      qr: (...args) => import("./live/documents.mjs").then(module => module.qrCanvas(...args)),
      document: (...args) => import("./live/documents.mjs").then(module => module.documentDownload(...args)),
      events: (...args) => enhance(args[0], () => import('./live/LiveAdapters').then(module => () => module.mountLiveEvents(...args))),
      membership: (...args) => enhance(args[0], () => import('./live/LiveAdapters').then(module => () => module.mountLiveMembership(...args))),
      gallery: (...args) => enhance(args[0], () => import('./live/LiveAdapters').then(module => () => module.mountLiveGallery(...args))),
      decorate: (view, _page, { reduced }) => {
        if (reduced) return;
        const cleanups = [
          ...Array.from(view.querySelectorAll<HTMLElement>('[data-animation]'), mountAnimation),
          ...Array.from(view.querySelectorAll<HTMLElement>('[data-rive]'), mountRive),
        ];
        return () => cleanups.forEach(cleanup => cleanup());
      },
    });
  } catch {
    host.textContent = 'AMORA could not connect to its configured production backend.';
  }
}

function enhance(host: HTMLElement, load: () => Promise<() => () => void>) {
  let cancelled = false;
  let cleanup: (() => void) | undefined;
  void load().then(mount => {
    if (!cancelled && host.isConnected) cleanup = mount();
  }).catch(() => { /* The built-in controls remain available. */ });
  return () => { cancelled = true; cleanup?.(); };
}
