// Run the same Worker and asset bundle locally with an isolated Supabase backend.
import { createServer } from 'node:http';
import { open, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { extname, resolve, sep } from 'node:path';
import worker from './worker.mjs';

const port = Number(process.env.AMORA_PORT ?? 3000);
const backend = new URL(process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321');
const publicReadOnly = process.env.AMORA_PUBLIC_READ_ONLY === 'true';
if (!publicReadOnly && !['127.0.0.1', 'localhost'].includes(backend.hostname)) {
  throw new Error('Preview writes require a local Supabase URL.');
}
const root = resolve('dist');
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
}));

const ASSETS = {
  async fetch(request) {
    try {
      const file = resolve(root, '.' + decodeURIComponent(new URL(request.url).pathname));
      if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) return new Response('Page not found', { status:404 });
      const body = request.method === 'HEAD' ? null : (await open(file)).readableWebStream({autoClose:true});
      return new Response(body, {headers:{'Content-Type':types.get(extname(file)) ?? 'application/octet-stream'}});
    } catch {
      return new Response('Page not found', { status:404 });
    }
  },
};

const env = {
  ASSETS, AMORA_LOCAL: 'true', SUPABASE_URL: backend.href,
  SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY, AMORA_SESSION_KEY: process.env.AMORA_SESSION_KEY,
};

function permitsReadOnly(req, path) {
  if (!path.startsWith('/api/')) return true;
  if (req.method === 'GET') return /^\/api\/(rest\/v1\/(events|campaigns|announcements|gallery_albums|gallery_photos)$|storage\/v1\/object\/sign\/amora-gallery\/)/.test(path);
  if (path === '/api/session/refresh') return true;
  return /^\/api\/(rest\/v1\/rpc\/intake_is_open$|storage\/v1\/object\/sign\/amora-gallery\/)/.test(path)
    && req.headers['x-amora-anonymous'] === '1';
}

createServer(async (req, res) => {
  try {
    const scheme = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const url = new URL(req.url, `${scheme}://${req.headers.host}`);
    if (publicReadOnly && !permitsReadOnly(req, url.pathname)) {
      res.writeHead(403, { 'Content-Type':'application/json', 'Cache-Control':'no-store' });
      res.end(JSON.stringify({ message:'This preview only reads public records.' }));
      return;
    }
    const request = new Request(url, {
      method:req.method, headers:req.headers,
      body:['GET', 'HEAD'].includes(req.method) ? undefined : Readable.toWeb(req), duplex:'half',
    });
    const response = await worker.fetch(request, env);
    const headers = Object.fromEntries(response.headers);
    if (response.headers.has('Set-Cookie')) headers['set-cookie'] = response.headers.getSetCookie();
    res.writeHead(response.status, headers);
    if (response.body) Readable.fromWeb(response.body).pipe(res);
    else res.end();
  } catch {
    res.writeHead(500);
    res.end('Preview unavailable');
  }
}).listen(port, process.env.AMORA_LISTEN_HOST || '0.0.0.0', () => process.stdout.write(`AMORA preview running on port ${port}\n`));
