// Local stand-in for Cloudflare: serves the repository root through cloudflare/worker.js, with an ASSETS
// binding that behaves like Workers static assets (html_handling: auto-trailing-slash, 404 page, ETag).
// Used by the browser tests and in CI. Usage: node tests/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import worker from '../cloudflare/worker.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8799);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.zip': 'application/zip' };

function resolveFile(p) {
  const clean = path.normalize(decodeURIComponent(p)).replace(/^(\.\.[/\\])+/, '');
  const abs = path.join(ROOT, clean);
  if (!abs.startsWith(ROOT)) return null;
  const tries = clean.endsWith('/') ? [path.join(abs, 'index.html')] : [abs, abs + '.html', path.join(abs, 'index.html')];
  for (const f of tries) { try { if (fs.statSync(f).isFile()) return f; } catch {} }
  return null;
}

export const ASSETS = {
  async fetch(req) {
    const url = new URL(typeof req === 'string' ? req : req.url);
    const f = resolveFile(url.pathname);
    if (!f) {
      const nf = path.join(ROOT, '404.html');
      return new Response(fs.existsSync(nf) ? fs.readFileSync(nf) : 'Not found', { status: 404, headers: { 'content-type': TYPES['.html'] } });
    }
    if (f.endsWith('index.html') && !url.pathname.endsWith('/') && !url.pathname.endsWith('.html')) {
      return new Response(null, { status: 307, headers: { location: url.pathname + '/' + url.search } });
    }
    const buf = fs.readFileSync(f);
    const etag = '"' + crypto.createHash('md5').update(buf).digest('hex') + '"';
    return new Response(buf, { status: 200, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', etag } });
  },
};

// SKILO_FAKE_AI=1: a stand-in for Workers AI that streams a canned answer (think block + first catalog link),
// so the assistant can be tested without a Cloudflare account.
export const FAKE_AI = {
  async run(model, { messages }) {
    const link = (messages[0].content.match(/https:\/\/skilo\.site\/i\/[^\s]+/) || ['https://skilo.site/explore/'])[0];
    const parts = ['<thi', 'nk>planning</think>', 'تمام! ', 'جرّب هذا: ', link];
    const enc = new TextEncoder();
    return new ReadableStream({ start(c) { for (const t of parts) c.enqueue(enc.encode(`data: ${JSON.stringify({ response: t })}\n\n`)); c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); } });
  },
};
const ENV = { ASSETS, ...(process.env.SKILO_FAKE_AI ? { AI: FAKE_AI } : {}) };

export function start(port = PORT) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = `http://localhost:${port}${req.url}`;
      let body;
      if (!['GET', 'HEAD'].includes(req.method)) { const chunks = []; for await (const c of req) chunks.push(c); body = Buffer.concat(chunks); }
      const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body }), ENV, { waitUntil() {} });
      const headers = {}; r.headers.forEach((v, k) => { headers[k] = v; });
      res.writeHead(r.status, headers);
      res.end(req.method === 'HEAD' ? undefined : Buffer.from(await r.arrayBuffer()));
    } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
  });
  return new Promise((ok) => server.listen(port, () => ok(server)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  start().then(() => console.log(`Skilo local worker on http://localhost:${PORT}`));
}
