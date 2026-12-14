import { makeApi } from './live/api.mjs';
import { mountPortal } from './live/portal.mjs';
import { qrCanvas, documentDownload } from './live/documents.mjs';
import { mountLiveEvents, mountLiveMembership, mountLiveGallery } from './live/LiveAdapters';
import './live/live.css';
import './live/pack-controls.css';

export function mountLiveLaunch(host: HTMLElement) {
  try {
    const api = makeApi({url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY});
    // A production session must never start the local demo or reuse its cache.
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistrations().then(async registrations => {
      for (const registration of registrations) if (registration.scope === new URL('./',location.href).href && registration.active?.scriptURL === new URL('./sw.js',location.href).href) await registration.unregister();
    }).catch(() => {});
    if ('caches' in window) void caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('amora-demo-shell-')).map(key=>caches.delete(key)))).catch(()=>{});
    mountPortal(host, api, {qr:qrCanvas, document:documentDownload, events:mountLiveEvents, membership:mountLiveMembership, gallery:mountLiveGallery, intakeLocked:true});
  } catch {
    host.textContent = 'AMORA could not connect to its configured production backend.';
  }
}
