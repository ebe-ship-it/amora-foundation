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

export default {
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
