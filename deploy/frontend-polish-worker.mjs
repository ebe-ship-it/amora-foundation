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

const amoraOriginalWorker = {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await proxy(request, url, env);
      const path = url.pathname.replace(/\/+$/, '') || '/';
      if (path === '/it' && ['GET', 'HEAD'].includes(request.method)) {
        return new Response(null,{status:308,headers:{Location:new URL('/member',url).href,'Cache-Control':'no-store'}});
      }
      if (path === '/guest-access-hotfix.js' && ['GET','HEAD'].includes(request.method)) return new Response(request.method==='HEAD'?null:"(() => {\n\"use strict\";\nif(!/^\\/guest\\/?$/.test(location.pathname))return;\nconst el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};\nconst btn=(label,fn,cls=\"section-link\")=>{const b=el(\"button\",label,cls);b.type=\"button\";b.addEventListener(\"click\",fn);return b;};\nconst label=(text,input)=>{const l=el(\"label\",text);l.append(input);return l;};\nconst input=(type,name)=>{const n=el(\"input\");n.type=type;n.name=name;return n;};\nconst normalize=x=>String(x||\"\").trim().replace(/[\\s-]/g,\"\").toLowerCase();\nconst valid=x=>/^[a-f0-9]{64}$/.test(x);\nconst money=x=>new Intl.NumberFormat(\"en-TZ\").format(Number(x))+\" TSh\";\nasync function request(action,fields={},file){\n const f=new FormData();f.append(\"action\",action);for(const [k,v] of Object.entries(fields))f.append(k,String(v));if(file)f.append(\"evidence\",file,file.name);\n const c=new AbortController(),timer=setTimeout(()=>c.abort(),40000);\n try{const r=await fetch(\"/api/functions/v1/guest-intake\",{method:\"POST\",headers:{\"X-Amora-Request\":\"1\",\"X-Amora-Anonymous\":\"1\",\"Accept\":\"application/json\"},body:f,cache:\"no-store\",signal:c.signal});const d=await r.json();if(!r.ok)throw Error(d.message||\"Request failed. Try again.\");return d;}finally{clearTimeout(timer);}\n}\nfunction saveKey(key){const u=URL.createObjectURL(new Blob([key+\"\\n\"],{type:\"text/plain\"}));const a=el(\"a\");a.href=u;a.download=\"AMORA-private-access.txt\";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}\nasync function copy(text,msg){try{await navigator.clipboard.writeText(text);msg.textContent=\"Copied.\";}catch{msg.textContent=\"Select and copy the displayed text.\";}}\nfunction init(status){\n if(status.dataset.guestRelease)return;\n const original=status.querySelector(\"form\"),oldInput=original?.querySelector('input[name=\"code\"]'),result=status.querySelector(\".guest-result\"),hero=document.querySelector(\".guest-hero\");\n if(!original||!oldInput||!result||!hero)return;\n status.dataset.guestRelease=\"1\";\n hero.querySelector(\"h1\").textContent=\"Guest tickets\";\n const eyebrow=hero.querySelector(\".eyebrow\");if(eyebrow)eyebrow.textContent=\"AMORA EVENTS\";\n hero.querySelector(\"p\").textContent=\"Pay, upload proof and save your access key. No account needed.\";\n const actions=document.querySelector(\".guest-actions\");\n const payment=el(\"section\",\"\",\"card section amora-guest-flow\");payment.id=\"guest-pay\";\n payment.append(el(\"h2\",\"Make a payment\"),el(\"p\",\"Choose an event and follow the steps.\",\"muted\"));\n status.parentNode.insertBefore(payment,status);\n const contact=document.getElementById(\"guest-contact\");if(contact)status.after(contact);\n if(actions){actions.replaceChildren(btn(\"Make a payment\",()=>payment.scrollIntoView({behavior:\"smooth\"}),\"primary\"),btn(\"Retrieve my ticket\",()=>status.scrollIntoView({behavior:\"smooth\"})));}\n status.querySelector(\"h2\").textContent=\"Retrieve your ticket\";\n const help=status.querySelector(\"#guest-reference-help\");if(help)help.textContent=\"Upload your saved key file or paste your private access key.\";\n // Preserve the deployed receipt and ticket document renderer; only call it after approval.\n original.hidden=true;original.style.display=\"none\";\n const lookup=el(\"form\",\"\",\"amora-guest-flow\"),keyField=input(\"password\",\"access_key\");keyField.autocomplete=\"off\";keyField.maxLength=100;keyField.required=true;\n const keyFile=input(\"file\",\"key_file\");keyFile.accept=\".txt,text/plain\";\n const check=el(\"button\",\"Check status\",\"primary\");check.type=\"submit\";\n lookup.append(label(\"Private access key\",keyField),label(\"Or upload saved key file\",keyFile),check);\n status.insertBefore(lookup,result);\n let seq=0;\n async function checkKey(){\n const key=normalize(keyField.value),attempt=++seq;\n result.replaceChildren(el(\"p\",\"Checking…\",\"muted\"));check.disabled=true;\n try{\n if(!valid(key))throw Error(\"Enter the complete private access key.\");\n const d=await request(\"status\",{code:key});if(attempt!==seq)return;\n const title={pending:\"Awaiting approval\",verified:\"Payment approved\",rejected:\"Payment denied\",clarification:\"More information needed\",reversed:\"Payment reversed\"}[d.status]||\"Payment status: \"+d.status;\n if(d.status===\"verified\"){\n   oldInput.value=key;original.requestSubmit();return;\n }\n result.replaceChildren(el(\"h3\",title),el(\"p\",[d.name,d.event,d.amount!=null?money(d.amount):\"\"].filter(Boolean).join(\" · \")));\n if(d.reason)result.append(el(\"p\",d.reason,\"notice\"));\n if(d.status===\"pending\")result.append(el(\"p\",\"Check again after the treasurer reviews your payment.\",\"muted\"));\n }catch(e){if(attempt===seq)result.replaceChildren(el(\"p\",e.message+\" If you already paid, do not pay again.\",\"notice\"));}\n finally{if(attempt===seq)check.disabled=false;}\n }\n lookup.addEventListener(\"submit\",e=>{e.preventDefault();checkKey();});\n keyFile.addEventListener(\"change\",async()=>{try{const f=keyFile.files?.[0];if(!f)return;if(f.size>256)throw Error(\"Choose your AMORA access key text file.\");const k=normalize(await f.text());if(!valid(k))throw Error(\"This is not a valid AMORA access key file.\");keyField.value=k;await checkKey();}catch(e){result.replaceChildren(el(\"p\",e.message,\"notice\"));}finally{keyFile.value=\"\";}});\n const observer=new MutationObserver(()=>{const h=result.querySelector(\"h3\");if(h?.textContent===\"Payment verified\")h.textContent=\"Payment approved\";for(const b of result.querySelectorAll(\"button\"))if(/^(Receipt|Ticket) (PDF|PNG)$/.test(b.textContent))b.textContent=\"Download \"+b.textContent.toLowerCase().replace(/(pdf|png)$/i,x=>x.toUpperCase());});observer.observe(result,{childList:true,subtree:true,characterData:true});\n const body=el(\"div\",\"\",\"amora-guest-flow\");payment.append(body);\n body.append(el(\"p\",\"Loading payment options…\",\"muted\"));\n request(\"options\").then(options=>{\n body.replaceChildren();\n if(!options.open){body.append(el(\"p\",\"Guest payments are currently closed.\",\"notice\"));return;}\n if(!options.events?.length){body.append(el(\"p\",\"No events are available for guest payments right now.\",\"notice\"));return;}\n const destination=options.destination,events=options.events;\n const form=el(\"form\",\"\",\"amora-guest-flow\"),event=el(\"select\");event.required=true;const empty=el(\"option\",\"Select event\");empty.value=\"\";event.append(empty);\n for(const ev of events){const o=el(\"option\",ev.name+\" · \"+money(ev.price_tzs));o.value=ev.id;event.append(o);}\n const pay=el(\"div\",\"\",\"notice amora-guest-flow\");\n const name=input(\"text\",\"name\");name.required=true;name.maxLength=150;name.autocomplete=\"name\";\n const evidence=input(\"file\",\"evidence\");evidence.required=true;evidence.accept=\"image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf\";\n const submit=el(\"button\",\"Submit payment\",\"primary\");submit.type=\"submit\";submit.disabled=true;\n const feedback=el(\"p\",\"\",\"notice\");feedback.hidden=true;feedback.setAttribute(\"role\",\"status\");\n const access=el(\"div\",\"\",\"card section amora-guest-flow\");access.hidden=true;\n let key=\"\",submitting=false,complete=false;\n function paint(){const ev=events.find(x=>x.id===event.value);pay.replaceChildren();submit.disabled=!ev||submitting||complete;if(!ev){pay.append(el(\"p\",\"Choose an event to see where to pay.\"));return;}pay.append(el(\"h3\",\"2. Pay through M-Pesa\"),el(\"strong\",money(ev.price_tzs)),el(\"p\",\"Number: \"+destination.number),el(\"p\",\"Recipient: \"+destination.recipient));if(destination.instructions)pay.append(el(\"p\",destination.instructions));const msg=el(\"p\",\"\",\"muted\");pay.append(btn(\"Copy payment number\",()=>copy(destination.number,msg)),msg,el(\"p\",\"Confirm the recipient and keep your transaction ID visible in the screenshot.\",\"muted\"));}\n event.addEventListener(\"change\",paint);paint();\n form.append(label(\"1. Choose an event\",event),pay,label(\"3. Your full name\",name),label(\"4. Upload M-Pesa screenshot\",evidence),el(\"p\",\"PNG, JPEG, WebP or PDF · max 4 MB\",\"muted\"),submit,feedback);\n body.append(form,access);\n function displayKey(){access.hidden=false;access.replaceChildren(el(\"h3\",\"Save your private access key\"),el(\"p\",\"Do not lose or share this key. Anyone with it can access your ticket.\",\"notice\"),el(\"p\",key,\"amora-guest-key\"),btn(\"Download key file\",()=>saveKey(key),\"primary\"));const msg=el(\"p\",\"\",\"muted\");access.append(btn(\"Copy access key\",()=>copy(key,msg)),msg,el(\"p\",\"Keep the file on your phone. Upload it here later to check your payment.\",\"muted\"));keyField.value=key;}\n form.addEventListener(\"submit\",async e=>{e.preventDefault();if(submitting||complete)return;const ev=events.find(x=>x.id===event.value),file=evidence.files?.[0];feedback.hidden=false;\n if(!ev||!name.value.trim()||!file||file.size<8||file.size>4194304){feedback.textContent=\"Choose an event and a receipt file up to 4 MB.\";return;}\n if(!key){key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,\"0\")).join(\"\");displayKey();}\n submitting=true;submit.disabled=true;feedback.textContent=\"Uploading payment proof…\";\n try{const d=await request(\"payment\",{code:key,event:ev.id,price:ev.price_tzs,name:name.value.trim(),number:destination.number,recipient:destination.recipient},file);if(d.submitted!==true)throw Error(\"Submission was not confirmed.\");complete=true;form.hidden=true;form.style.display=\"none\";access.prepend(el(\"h2\",\"Payment submitted!\"),el(\"p\",\"Awaiting approval\",\"notice\"));access.append(btn(\"Check my payment\",()=>{status.scrollIntoView({behavior:\"smooth\"});checkKey();}));access.scrollIntoView({behavior:\"smooth\",block:\"nearest\"});}\n catch(err){feedback.textContent=(err.message||\"Submission not confirmed.\")+\" Save your key and check status before retrying. Do not pay again.\";}\n finally{submitting=false;submit.disabled=complete;}\n });\n }).catch(()=>body.replaceChildren(el(\"p\",\"Payment options are unavailable. Refresh or contact AMORA.\",\"notice\")));\n}\nfunction scan(){const s=document.getElementById(\"guest-status\");if(s)init(s);}\nnew MutationObserver(scan).observe(document.documentElement,{subtree:true,childList:true});scan();\n})();",{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
      if ((publicRoutes.has(path) || protectedRoutes.has(path)) && ['GET', 'HEAD'].includes(request.method)) {
        const page = await env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
        if(path === '/guest' && request.method==='GET' && page.ok){const res=new HTMLRewriter().on('head',{element(e){e.append("<style>#guest-pay .amora-guest-flow,#guest-status .amora-guest-flow{display:grid;gap:12px;min-width:0}#guest-pay .amora-guest-flow[hidden]{display:none!important}#guest-pay label,#guest-status label{display:grid;gap:6px;min-width:0}#guest-pay :is(input,select,button),#guest-status :is(input,button){max-width:100%;min-width:0;box-sizing:border-box}#guest-pay input[type=file],#guest-status input[type=file]{width:100%}#guest-pay .amora-guest-key{font-family:monospace;overflow-wrap:anywhere;user-select:all;padding:12px;border:1px solid currentColor;border-radius:8px}#guest-pay button,#guest-status button{min-height:44px}</style>",{html:true});}}).on('body',{element(e){e.append('<script src="/guest-access-hotfix.js" defer></script>',{html:true});}}).transform(page);return pageHeaders(res,true);}
        return pageHeaders(page, protectedRoutes.has(path));
      }
      return pageHeaders(await env.ASSETS.fetch(request), false);
    } catch {
      return json({ message: 'AMORA could not connect. Please try again.' }, 503);
    }
  },
};

const amoraFrontendPolish = "(()=>{\n'use strict';\nconst css=`\n#app .scanner-stage{box-sizing:border-box;width:100%;max-width:100%;min-width:0;grid-template-columns:minmax(0,1fr);padding:clamp(10px,3vw,18px);gap:12px;overflow:hidden}\n#app .scanner-stage > *{box-sizing:border-box;min-width:0;max-width:100%}\n#app .scanner-frame{box-sizing:border-box;width:100%;max-width:100%;min-width:0;min-height:0;aspect-ratio:4/3;max-height:360px;margin:0;display:grid;grid-template-columns:minmax(0,1fr);place-content:center;justify-items:center;gap:8px;padding:12px;text-align:center;background:#17212b}\n#app .scanner-frame:after{inset:14% 17%;border:2px solid #f4e9d5;border-radius:14px}\n#app .scanner-frame > span{position:relative;z-index:0;max-width:100%;font-size:clamp(12px,3.4vw,15px);line-height:1.35;white-space:normal;overflow-wrap:anywhere;padding-inline:10%;color:#f4e9d5}\n#app .scanner-frame:has(video) > :is(span,svg){visibility:hidden}\n#app .scanner-stage > p{margin:0;line-height:1.45;font-size:.88rem;overflow-wrap:anywhere}\n#app .scanner-stage > button{width:100%;min-height:44px;margin:0;white-space:normal}\n#app .scanner-stage input[type=file]{box-sizing:border-box;width:100%;max-width:100%;min-width:0;font-size:.8rem;padding:8px}\n#app .scanner-stage label{display:grid;gap:6px;min-width:0}\n#app form:has(.scanner-stage){min-width:0;max-width:100%;grid-template-columns:minmax(0,1fr)}\n#app form:has(.scanner-stage) :is(input,select){min-width:0;max-width:100%;box-sizing:border-box}\n#app.home-editorial-mode{--home-paper:#f8f3eb;--home-text:#3b2028;--home-muted:#57484a;--home-line:#e5d9d1;--home-card:#fffdf9;--home-accent:#731b36;--home-red:#731b36;background:var(--home-paper)}\nhtml[data-theme=dark] #app.home-editorial-mode{--home-paper:#201a1d;--home-text:#fff0e5;--home-muted:#dac9c8;--home-line:#58434a;--home-card:#2f2529;--home-accent:#ffbacb}\n#app.home-editorial-mode>.live-header{background:#fffaf3!important;color:#731b36!important;position:relative;inset:auto;min-height:64px;border-bottom:1px solid #e5d9d1;justify-content:space-between}\n#app.home-editorial-mode>.live-header :is(.amora-brand,.brand-words strong,.brand-words small,.am-public-brand,.am-public-brand-words){color:#731b36!important}\n#app.home-editorial-mode>.live-header :is(.amora-home-header-links,.amora-home-header-login,.am-public-center,.am-public-sign-in){display:none!important}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu,.theme-control){color:#731b36!important;background:transparent!important;border:1px solid #d9c5c9!important;border-radius:8px;min-height:44px;min-width:44px}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu){font-size:0!important;position:relative}\n#app.home-editorial-mode>.live-header :is(.workspace-menu-toggle,.am-public-menu)::after{content:'⋮';font-size:26px;line-height:1;display:block;color:#731b36}\n#app.home-editorial-mode .amora-home-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr);min-height:calc(100svh - 64px);padding:0;align-items:center;overflow:hidden;background:#2c3929;color:#fffaf2}\n#app.home-editorial-mode .amora-home-scene{position:absolute;inset:0;width:100%;height:100%;min-height:0;z-index:-2;margin:0}\n#app.home-editorial-mode .amora-home-scene img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center}\n#app.home-editorial-mode .amora-home-hero::after{display:block;content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(90deg,#15241bd9 0%,#19261b94 50%,#1a281a17 100%)}\n#app.home-editorial-mode .amora-home-hero-copy{position:relative;z-index:1;max-width:760px;width:100%;min-width:0;box-sizing:border-box;padding:clamp(24px,7vw,100px);gap:16px}\n#app.home-editorial-mode .amora-home-hero h1{font-size:clamp(42px,7.3vw,104px)!important;line-height:1;max-width:13ch;color:#fffaf2!important;letter-spacing:-.045em}\n#app.home-editorial-mode .amora-home-hero .amora-home-intro{color:#fffaf2!important;font-size:clamp(15px,2vw,20px);max-width:36ch;line-height:1.55}\n#app.home-editorial-mode .amora-home-hero h1::after{background:#eacb94}\n#app.home-editorial-mode .amora-home-actions{display:flex;flex-wrap:wrap;gap:10px}\n#app.home-editorial-mode .amora-home-actions .amora-home-button{min-height:48px;border-radius:9px;padding:12px 18px;white-space:normal;text-align:center;font-size:14px}\n#app.home-editorial-mode .amora-home-red{background:#731b36;color:#fff}\n#app.home-editorial-mode .amora-home-outline{background:#fffaf2;color:#731b36;border-color:#fffaf2}\n#app.home-editorial-mode .amora-home-actions .amora-home-text-link{display:none}\n#app.home-editorial-mode .amora-home-mission{padding-block:clamp(42px,7vw,94px)}\n#app.home-editorial-mode .amora-home-feature,#app.home-editorial-mode .amora-home-footer{background:#54182e;color:#fff8ef}\n#app.home-editorial-mode .amora-home-event-art{background:#401322}\n#app.home-editorial-mode .amora-home-card{border-radius:14px}\n#app.home-editorial-mode .amora-home-card-icon{background:#eee2d6;color:#731b36}\n#app.home-editorial-mode .amora-home-band{background:#54182e}\n@media(max-width:600px){#app.home-editorial-mode .amora-home-hero::after{background:linear-gradient(0deg,#17251ce8 0%,#19261b8f 55%,#19261b30 100%)}#app.home-editorial-mode .amora-home-hero{align-items:end}#app.home-editorial-mode .amora-home-hero-copy{padding:30px 20px 52px}#app.home-editorial-mode .amora-home-actions{display:grid;grid-template-columns:minmax(0,1fr);width:100%;max-width:340px}#app.home-editorial-mode .amora-home-scene img{object-position:58% center}}\n@keyframes amora-soft-reveal{from{opacity:.65;transform:translateY(10px)}to{opacity:1;transform:none}}\n@keyframes amora-warm-section{from{background-color:transparent}to{background-color:#a86e5810}}\n@supports(animation-timeline:view()){ @media(prefers-reduced-motion:no-preference){#app.home-editorial-mode :is(.amora-home-mission,.amora-home-ways,.amora-home-feature){animation:amora-soft-reveal linear both;animation-timeline:view();animation-range:entry 0% entry 65%}#app.home-editorial-mode .amora-home-card{animation:amora-warm-section linear both;animation-timeline:view();animation-range:entry 0% cover 35%}}}\n@media(prefers-reduced-motion:reduce){#app.home-editorial-mode *{animation:none!important;transition:none!important}}\n`;\nconst style=document.createElement('style');style.id='amora-frontend-polish';style.textContent=css;document.head.append(style);\nfunction polish(){const home=document.querySelector('#app.home-editorial-mode');if(!home)return;const first=home.querySelector('.amora-home-actions .amora-home-red');if(first&&first.getAttribute('href')==='/events'){first.setAttribute('href','/member');first.textContent='Member sign in';}const menu=home.querySelector('.workspace-menu-toggle,.am-public-menu');if(menu&&!menu.hasAttribute('aria-label'))menu.setAttribute('aria-label','Open navigation menu');}\nnew MutationObserver(polish).observe(document.documentElement,{childList:true,subtree:true});polish();\n})();\n";
export default { async fetch(request,env,ctx) {
 const path=new URL(request.url).pathname.replace(/\/+$/, '') || '/';
 if(request.method==='GET'&&path==='/frontend-polish.js')return new Response(amoraFrontendPolish,{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const response=await amoraOriginalWorker.fetch(request,env,ctx);
 if(request.method==='GET'&&response.ok&&(publicRoutes.has(path)||protectedRoutes.has(path))&&response.headers.get('Content-Type')?.includes('text/html'))return new HTMLRewriter().on('head',{element(e){e.append('<script src="/frontend-polish.js" defer></script>',{html:true});}}).transform(response);
 return response;
}};
