const protectedRoutes = new Set(['/member', '/members', '/admin', '/treasurer', '/staff', '/setup']);
const publicRoutes = new Set(['/', '/events', '/guest', '/gallery', '/verify', '/guide', '/credits']);
const cookieName = '__Host-amora';
const lifetime = 12 * 60 * 60;
const cookieAttributes = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const privateHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(value, status = 200) {
  return Response.json(value, { status, headers: privateHeaders });
}

function cookieResponse(response, value, seconds) {
  const headers = new Headers(response.headers);
  headers.append('Set-Cookie', `${cookieName}=${value}; ${cookieAttributes}; Max-Age=${seconds}`);
  return new Response(response.body, { status: response.status, headers });
}

function pack(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function unpack(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

async function keyFor(env) {
  if (!env.AMORA_SESSION_KEY || !/^[A-Za-z0-9_-]{43}$/.test(env.AMORA_SESSION_KEY)) {
    throw new Error('Session encryption is unavailable.');
  }
  return crypto.subtle.importKey('raw', unpack(env.AMORA_SESSION_KEY), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function readSession(request, env) {
  const cookie = request.headers.get('Cookie')?.split(/;\s*/).find(value => value.startsWith(cookieName + '='));
  if (!cookie) return null;
  try {
    const [iv, payload] = cookie.slice(cookieName.length + 1).split('.');
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unpack(iv) }, await keyFor(env), unpack(payload));
    const session = JSON.parse(decoder.decode(bytes));
    return session.end > Date.now() ? session : null;
  } catch {
    return null;
  }
}

async function storeSession(data, env, end = Date.now() + lifetime * 1000) {
  const { access_token: access, refresh_token: refresh } = data;
  const expires = Number(data.expires_at) * 1000 || Date.now() + Number(data.expires_in) * 1000;
  if (typeof access !== 'string' || access.split('.').length !== 3 || typeof refresh !== 'string' || !refresh || !Number.isFinite(expires)) {
    return cookieResponse(json({ message: 'Sign-in could not be confirmed.' }, 502), '', 0);
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(env),
    encoder.encode(JSON.stringify({ access, refresh, end, expires })));
  const value = `${pack(iv)}.${pack(new Uint8Array(ciphertext))}`;
  if (value.length > 3800) return json({ message: 'This session could not be stored securely.' }, 502);
  return cookieResponse(json({ expiresAt: Math.min(expires, end) }), value, Math.max(0, Math.floor((end - Date.now()) / 1000)));
}

function backend(env) {
  const url = new URL(env.SUPABASE_URL);
  const hosted = url.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) && !url.port;
  const local = env.AMORA_LOCAL === 'true' && url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  if ((!hosted && !local) || !env.SUPABASE_PUBLISHABLE_KEY) throw new Error('Invalid backend configuration.');
  return url.origin;
}

function upstream(request, url, env, { session, body, contentType, origin } = {}) {
  const headers = new Headers({ apikey: env.SUPABASE_PUBLISHABLE_KEY });
  if (session) headers.set('Authorization', 'Bearer ' + session.access);
  if (origin) headers.set('Origin', origin);
  for (const name of ['Accept', 'Prefer', 'X-Upsert', 'Range', 'Content-Type']) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  if (contentType) headers.set('Content-Type', contentType);
  const payload = body ?? (request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body);
  return fetch(url, { method: request.method, headers, body: payload, duplex: 'half', redirect: 'error' });
}

function clean(response, media = false) {
  const headers = new Headers(privateHeaders);
  // Fetch may have decoded the upstream body. Let the runtime frame the outgoing stream.
  for (const name of ['Content-Type', 'Content-Range', 'Accept-Ranges']) {
    if (response.headers.has(name)) headers.set(name, response.headers.get(name));
  }
  if (media) {
    headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
    headers.set('Referrer-Policy', 'no-referrer');
    if (response.ok && !/^(image\/(jpeg|png|webp)|application\/(pdf|octet-stream))(;|$)/i.test(headers.get('Content-Type') ?? '')) {
      return json({ message: 'Unsupported file.' }, 415);
    }
  }
  return new Response(response.body, { status: response.status, headers });
}

async function proxy(request, url, env) {
  const base = backend(env);
  const path = url.pathname.slice(4);
  const method = request.method;
  const signedFile = ['GET', 'HEAD'].includes(method) && /^\/storage\/v1\/object\/sign\/(amora-gallery|payment-evidence)\//.test(path) && url.searchParams.has('token');
  if (signedFile) return clean(await upstream(request, base + path + url.search, env), true);

  // Custom header limits cross-origin browser requests. Only this origin may send writes.
  if (request.headers.get('X-Amora-Request') !== '1' ||
      (method !== 'GET' && request.headers.get('Origin') !== url.origin)) {
    return json({ message: 'Request origin rejected.' }, 403);
  }
  const origin = url.origin;
  const session = request.headers.get('X-Amora-Anonymous') === '1' ? null : await readSession(request, env);

  if (path === '/session/refresh' && method === 'POST') {
    if (!session) return cookieResponse(json({ message: 'Sign in again.' }, 401), '', 0);
    if (session.expires - Date.now() > 60_000) return json({ expiresAt: Math.min(session.expires, session.end) });
    const response = await upstream(request, base + '/auth/v1/token?grant_type=refresh_token', env,
      { body: JSON.stringify({ refresh_token: session.refresh }), contentType: 'application/json' });
    if ([400, 401, 403].includes(response.status)) return cookieResponse(json({ message: 'Session expired. Sign in again.' }, 401), '', 0);
    if (!response.ok) return json({ message: 'The session could not be refreshed. Try again.' }, 503);
    return storeSession(await response.json(), env, session.end);
  }

  if (path === '/session/sign-out' && method === 'POST') {
    let revoked = !session;
    if (session) {
      try {
        const response = await upstream(request, base + '/auth/v1/logout?scope=local', env, { session, body: '{}' });
        revoked = response.ok;
      } catch { /* Expire the browser cookie even if upstream sign-out is unavailable. */ }
    }
    return cookieResponse(revoked ? json({ signedOut: true }) : json({ message: 'Signed out on this device. Server sign-out could not be confirmed.' }, 503), '', 0);
  }

  if (path === '/functions/v1/issued-accounts' && method === 'POST') {
    const reader = request.body?.getReader();
    const parts = [];
    let length = 0;
    if (!reader) return json({ message: 'Invalid request.' }, 400);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) {
        await reader.cancel();
        return json({ message: 'Request too large.' }, 413);
      }
      parts.push(value);
    }
    const raw = await new Blob(parts).text();
    let action;
    try { action = JSON.parse(raw)?.action; } catch { return json({ message: 'Invalid request.' }, 400); }
    const publicAction = action === 'login' || action === 'bootstrap';
    if (!publicAction && !session) return json({ message: 'Sign in again.' }, 401);
    // Check configuration before asking Auth to issue credentials.
    if (action === 'login') await keyFor(env);
    const response = await upstream(request, base + path, env, { session: publicAction ? null : session, origin, body: raw, contentType: 'application/json' });
    if (response.ok && action === 'login') return storeSession(await response.json(), env);
    if (response.ok && (action === 'change' || action === 'change_id')) return cookieResponse(clean(response), '', 0);
    return clean(response);
  }

  const auth = path.startsWith('/auth/v1/');
  const mfaVerify = /^\/auth\/v1\/factors\/[a-f0-9-]{36}\/verify$/i.test(path);
  if (auth && !(path === '/auth/v1/user' && method === 'GET' ||
      method === 'POST' && (path === '/auth/v1/factors' || /^\/auth\/v1\/factors\/[a-f0-9-]{36}\/(challenge|verify)$/i.test(path)))) {
    return json({ message: 'Unknown account operation.' }, 404);
  }

  const rest = /^\/rest\/v1\/(?:rpc\/)?[a-z][a-z_]*$/.test(path) && ['GET', 'POST', 'PATCH', 'DELETE'].includes(method);
  const storage = /^\/storage\/v1\/object\/(?:sign\/)?(?:amora-gallery|payment-evidence)(?:\/[^\\]*)?$/.test(path) && ['POST', 'DELETE'].includes(method);
  const guest = method === 'POST' && path === '/functions/v1/guest-intake';
  const proof = method === 'POST' && path === '/functions/v1/member-proof';
  if (!(auth || rest || storage || guest || proof)) return json({ message: 'Unknown operation.' }, 404);
  if ((auth || proof) && !session) return json({ message: 'Sign in again.' }, 401);
  const response = await upstream(request, base + path + url.search, env, { session, origin });
  if (mfaVerify && response.ok) return storeSession(await response.json(), env, session.end);
  return clean(response);
}

function pageHeaders(response, privatePage) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
  if (privatePage) headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
}

const originalWorker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await proxy(request, url, env);
      const path = url.pathname.replace(/\/+$/, '') || '/';
      if (path === '/it' && ['GET', 'HEAD'].includes(request.method)) {
        return new Response(null,{status:308,headers:{Location:new URL('/member',url).href,'Cache-Control':'no-store'}});
      }
      if ((publicRoutes.has(path) || protectedRoutes.has(path)) && ['GET', 'HEAD'].includes(request.method)) {
        const page = await env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
        return pageHeaders(page, protectedRoutes.has(path));
      }
      return pageHeaders(await env.ASSETS.fetch(request), false);
    } catch {
      return json({ message: 'AMORA could not connect. Please try again.' }, 503);
    }
  },
};

const landingCSS="\n#app .scanner-stage{box-sizing:border-box;width:100%;max-width:100%;min-width:0;grid-template-columns:minmax(0,1fr);padding:clamp(10px,3vw,18px);gap:12px;overflow:hidden}\n#app .scanner-stage > *{box-sizing:border-box;min-width:0;max-width:100%}\n#app .scanner-frame{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:4/3;max-height:360px;margin:0;display:grid;grid-template-columns:minmax(0,1fr);place-content:center;justify-items:center;gap:8px;padding:12px;text-align:center;background:#17212b}\n#app .scanner-frame:after{inset:14% 17%;border:2px solid #f4e9d5;border-radius:14px}\n#app .scanner-frame > span{position:relative;z-index:0;max-width:100%;font-size:clamp(12px,3.4vw,15px);line-height:1.35;white-space:normal;overflow-wrap:anywhere;padding-inline:10%;color:#f4e9d5}\n#app .scanner-frame:has(video) > :is(span,svg){visibility:hidden}\n#app .scanner-stage > p{margin:0;line-height:1.45;font-size:.88rem;overflow-wrap:anywhere}\n#app .scanner-stage > button{width:100%;min-height:44px;margin:0;white-space:normal}\n#app .scanner-stage input[type=file]{box-sizing:border-box;width:100%;max-width:100%;min-width:0;font-size:.8rem;padding:8px}\n#app .scanner-stage label{display:grid;gap:6px;min-width:0}\n#app form:has(.scanner-stage){min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr)}\n#app form:has(.scanner-stage) :is(input,select){min-width:0;max-width:100%;box-sizing:border-box}\n#app.home-editorial-mode{--home-paper:#f8f3eb;--home-text:#3b2028;--home-muted:#57484a;--home-line:#e5d9d1;--home-card:#fffdf9;--home-accent:#731b36;--home-red:#731b36;background:var(--home-paper)}\nhtml[data-theme=dark] #app.home-editorial-mode{--home-paper:#201a1d;--home-text:#fff0e5;--home-muted:#dac9c8;--home-line:#58434a;--home-card:#2f2529;--home-accent:#ffbacb}\n#app.home-editorial-mode>.live-header{background:#fffaf3!important;color:#731b36!important;position:relative;inset:auto;min-height:64px;border-bottom:1px solid #e5d9d1;justify-content:space-between}\n#app.home-editorial-mode>.live-header :is(.amora-brand,.brand-words strong,.brand-words small,.am-public-brand,.am-public-brand-words){color:#731b36!important}\n#app.home-editorial-mode>.live-header :is(.amora-home-header-links,.amora-home-header-login,.am-public-center,.am-public-sign-in){display:none!important}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu,.theme-control){color:#731b36!important;background:transparent!important;border:1px solid #d9c5c9!important;border-radius:8px;min-height:44px;min-width:44px}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu){font-size:0!important;position:relative}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu)::after{content:'⋮';font-size:26px;line-height:1;display:block;color:#731b36}\n#app.home-editorial-mode .amora-home-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);min-height:calc(100svh - 64px);padding:0;align-items:center;overflow:hidden;background:#2c3929;color:#fffaf2}\n#app.home-editorial-mode .amora-home-scene{position:absolute;inset:0;width:100%;height:100%;min-height:0;z-index:-2;margin:0}\n#app.home-editorial-mode .amora-home-scene img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center}\n#app.home-editorial-mode .amora-home-hero::after{display:block;content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,#15241bd9 0%,#19261b94 50%,#1a281a17 100%)}\n#app.home-editorial-mode .amora-home-hero-copy{position:relative;z-index:1;max-width:760px;width:100%;min-width:0;box-sizing:border-box;padding:clamp(24px,7vw,100px);gap:16px}\n#app.home-editorial-mode .amora-home-hero h1{font-size:clamp(42px,7.3vw,104px)!important;line-height:1;max-width:13ch;color:#fffaf2!important;letter-spacing:-.045em}\n#app.home-editorial-mode .amora-home-hero .amora-home-intro{color:#fffaf2!important;font-size:clamp(15px,2vw,20px);max-width:36ch;line-height:1.55}\n#app.home-editorial-mode .amora-home-hero h1::after{background:#eacb94}\n#app.home-editorial-mode .amora-home-actions{display:flex;flex-wrap:wrap;gap:10px}\n#app.home-editorial-mode .amora-home-actions .amora-home-button{min-height:48px;border-radius:9px;padding:12px 18px;white-space:normal;text-align:center;font-size:14px}\n#app.home-editorial-mode .amora-home-red{background:#731b36;color:#fff}\n#app.home-editorial-mode .amora-home-outline{background:#fffaf2;color:#731b36;border-color:#fffaf2}\n#app.home-editorial-mode .amora-home-actions .amora-home-text-link{display:none}\n#app.home-editorial-mode .amora-home-mission{padding-block:clamp(42px,7vw,94px)}\n#app.home-editorial-mode .amora-home-feature,#app.home-editorial-mode .amora-home-footer{background:#54182e;color:#fff8ef}\n#app.home-editorial-mode .amora-home-event-art{background:#401322}\n#app.home-editorial-mode .amora-home-card{border-radius:14px}\n#app.home-editorial-mode .amora-home-card-icon{background:#eee2d6;color:#731b36}\n#app.home-editorial-mode .amora-home-band{background:#54182e}\n@media(max-width:600px){#app.home-editorial-mode .amora-home-hero::after{background:linear-gradient(0deg,#17251ce8 0%,#19261b8f 55%,#19261b30 100%)}#app.home-editorial-mode .amora-home-hero{align-items:end}#app.home-editorial-mode .amora-home-hero-copy{padding:30px 20px 52px}#app.home-editorial-mode .amora-home-actions{display:grid;grid-template-columns:minmax(0,1fr);width:100%;max-width:340px}#app.home-editorial-mode .amora-home-scene img{object-position:58% center}}\n@keyframes amora-soft-reveal{from{opacity:.65;transform:translateY(10px)}to{opacity:1;transform:none}}\n@keyframes amora-warm-section{from{background-color:transparent}to{background-color:#a86e5810}}\n@supports(animation-timeline:view()){ @media(prefers-reduced-motion:no-preference){#app.home-editorial-mode :is(.amora-home-mission,.amora-home-ways,.amora-home-feature){animation:amora-soft-reveal linear both;animation-timeline:view();animation-range:entry 0% entry 65%}#app.home-editorial-mode .amora-home-card{animation:amora-warm-section linear both;animation-timeline:view();animation-range:entry 0% cover 35%}}}\n@media(prefers-reduced-motion:reduce){#app.home-editorial-mode *{animation:none!important;transition:none!important}}\n\nhtml #app.home-editorial-mode>.live-header{position:relative!important;inset:auto!important;min-height:66px!important;padding:10px clamp(18px,5vw,76px)!important;background:#fffaf2!important;color:#701b34!important;border-bottom:1px solid #e6d6c7!important;z-index:30}\nhtml #app.home-editorial-mode>.live-header .amora-home-header-links,html #app.home-editorial-mode>.live-header .amora-home-header-login,html #app.home-editorial-mode>.live-header .theme-control{display:none!important}\nhtml #app.home-editorial-mode>.live-header .workspace-menu-toggle{display:grid!important;place-items:center;width:46px;min-height:46px!important;border-radius:50%!important;font-size:0!important;padding:0!important}\nhtml #app.home-editorial-mode .amora-home-hero{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto!important;min-block-size:calc(100svh - 66px)!important;min-height:calc(100svh - 66px)!important;overflow:hidden!important;isolation:isolate!important;padding:0!important}\nhtml #app.home-editorial-mode .amora-home-scene{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;block-size:100%!important;min-height:0!important;z-index:0!important;margin:0!important}\nhtml #app.home-editorial-mode .amora-home-scene img{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;block-size:100%!important;object-fit:cover!important;object-position:60% center!important}\nhtml #app.home-editorial-mode .amora-home-hero::after{display:block!important;z-index:1!important;background:linear-gradient(90deg,#151e16eb,#18231ac4 38%,#17231a15 100%)!important}\nhtml #app.home-editorial-mode .amora-home-hero-copy{position:relative!important;z-index:2!important;max-width:760px!important;padding:clamp(36px,7vw,100px)!important;gap:17px!important;align-content:center!important}\nhtml #app.home-editorial-mode .amora-home-hero h1{font-family:Georgia,serif!important;font-weight:400!important;font-size:clamp(3rem,7.4vw,7rem)!important;line-height:.98!important;max-width:12ch!important;color:#fffaf1!important;text-wrap:balance}\nhtml #app.home-editorial-mode .amora-home-hero h1 em{color:#f0d2a0;font-weight:400}\nhtml #app.home-editorial-mode .amora-home-actions .amora-home-button{min-height:50px!important;font-size:14px!important;padding:12px 20px!important;border-radius:7px!important}\nhtml #app.home-editorial-mode .amora-home-scene figcaption{position:absolute;right:12px;bottom:12px;z-index:3;background:#161d18c9;color:#fff6e8;padding:5px 8px;font:500 10px/1.4 system-ui;border-radius:4px}\nhtml #app.home-editorial-mode .amora-home-scene figcaption a{color:inherit}\nhtml #app.home-editorial-mode .amora-home-mission{padding-block:clamp(48px,8vw,108px)}\nhtml #app.home-editorial-mode #workspace-navigation{max-height:calc(100dvh - 70px);overflow:auto}\n@media(max-width:600px){html #app.home-editorial-mode .amora-home-hero{align-items:end!important}html #app.home-editorial-mode .amora-home-hero::after{background:linear-gradient(0deg,#131c15f5 0%,#152119c7 31%,#18241a6b 65%,#15201916 100%)!important}html #app.home-editorial-mode .amora-home-hero-copy{padding:36px 24px 64px!important;gap:13px!important}html #app.home-editorial-mode .amora-home-hero h1{font-size:clamp(2.75rem,12vw,4.1rem)!important}html #app.home-editorial-mode .amora-home-scene img{object-position:70% center!important}html #app.home-editorial-mode .amora-home-actions{display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%;max-width:340px}}\n@media(max-height:500px){html #app.home-editorial-mode .amora-home-hero-copy{padding:24px!important}html #app.home-editorial-mode .amora-home-hero h1{font-size:clamp(2rem,9vh,3.3rem)!important}}\n";
const landingJS="(()=>{\"use strict\";function enhance(){const app=document.querySelector('#app.home-editorial-mode');if(!app)return;const hero=app.querySelector('.amora-home-hero');if(hero&&!hero.dataset.premiumLanding){hero.dataset.premiumLanding=\"2\";const title=hero.querySelector('h1');if(title){const accent=document.createElement('em');accent.textContent='Foundation.';title.replaceChildren(document.createTextNode('Welcome to AMORA '),accent);}const image=hero.querySelector('.amora-home-scene img'),caption=hero.querySelector('figcaption');if(image){const original=image.getAttribute('src'),alt=image.alt,oldCaption=caption?.textContent;image.addEventListener('error',()=>{image.src=original;image.alt=alt;if(caption)caption.textContent=oldCaption;},{once:true});image.src='/api/amora-landing-garden';image.alt='Sunlit tropical garden with flowering plants';if(caption){const credit=document.createElement('a');credit.href='https://unsplash.com/photos/GUWn7a4i4kY';credit.textContent='Garden photo: DL314 Lin';credit.target='_blank';credit.rel='noopener noreferrer';caption.replaceChildren(credit);}}}const nav=app.querySelector('#workspace-navigation');if(nav&&!nav.querySelector('[data-amora-home-theme]')){const theme=document.createElement('button');theme.type='button';theme.className='quiet-button';theme.dataset.amoraHomeTheme='1';theme.textContent='Switch light / dark appearance';theme.addEventListener('click',()=>app.querySelector('.live-header .theme-control')?.click());nav.append(theme);const link=document.createElement('a');link.href='/member#Tickets';link.textContent='My tickets';nav.append(link);}}new MutationObserver(enhance).observe(document.documentElement,{subtree:true,childList:true});enhance();})();";
const landingPhoto="https://images.unsplash.com/photo-1649588197190-5c7278e58810?auto=format&fit=crop&fm=jpg&q=82&w=1800";
export default {async fetch(request,env,ctx){const path=new URL(request.url).pathname.replace(/\/+$/,'')||'/';if(request.method==='GET'&&path==='/api/amora-landing-v2.js')return new Response(landingJS,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});if(request.method==='GET'&&path==='/api/amora-landing-garden'){try{const photo=await fetch(landingPhoto,{redirect:'error',cf:{cacheEverything:true,cacheTtl:86400}});if(!photo.ok||!/^image\/(jpeg|webp|png)/i.test(photo.headers.get('Content-Type')||''))throw Error('Image unavailable');return new Response(photo.body,{headers:{'Content-Type':photo.headers.get('Content-Type'),'Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'}});}catch{return new Response('Image unavailable',{status:502,headers:{'Cache-Control':'no-store'}});}}const response=await originalWorker.fetch(request,env,ctx);if(request.method==='GET'&&path==='/'&&response.ok&&response.headers.get('Content-Type')?.includes('text/html')){const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');const page=new Response(response.body,{status:response.status,headers});return new HTMLRewriter().on('head',{element(e){e.append('<style id="amora-premium-home-v2">'+landingCSS+'</style><script src="/api/amora-landing-v2.js" defer></script>',{html:true});}}).transform(page);}return response;}};
