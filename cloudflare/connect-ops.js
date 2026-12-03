// No request payloads, IPs, identifiers, or project summaries are written to analytics.
const windows = new Map();
const cors = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
export async function mcpGuard(request, env) {
  const origin = request.headers.get('origin');
  // Public native clients normally have no Origin. Browser access is restricted to Skilo/local development.
  if (origin && !['https://skilo.site', 'http://localhost:8799', 'http://127.0.0.1:8799'].includes(origin)) return new Response('Origin not allowed', { status: 403, headers: { 'Vary': 'Origin' } });
  if (request.method === 'OPTIONS') return null;
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  let allowed;
  if (env.MCP_RATE_LIMITER) {
    // Cloudflare stores an ephemeral opaque key; no raw IP is sent to analytics.
    const bytes = new TextEncoder().encode(`${Math.floor(Date.now()/86400000)}:${ip}`);
    const key = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2,'0')).join('');
    try { allowed = (await env.MCP_RATE_LIMITER.limit({ key })).success; }
    catch { return new Response(JSON.stringify({ error: 'Rate limiter unavailable' }), { status: 503, headers: cors }); }
  } else {
    const now = Date.now();
    for (const [k, v] of windows) if (v.reset < now) windows.delete(k);
    if (!windows.has(ip)) { if (windows.size >= 4096) return new Response('Busy', { status: 503 }); windows.set(ip, { n: 0, reset: now + 60000 }); }
    allowed = ++windows.get(ip).n <= 120;
  }
  return allowed ? null : new Response(JSON.stringify({ error: 'Too many requests; retry in 60 seconds' }), { status: 429, headers: { ...cors, 'Retry-After': '60' } });
}
export function recordMetric(env, tool, outcome, ms) {
  try { env.MCP_ANALYTICS?.writeDataPoint({ blobs: ['connect-v2', tool, outcome], doubles: [ms] }); } catch { /* analytics never breaks catalog access */ }
}
export async function health(request, env) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  const started = Date.now();
  try {
    const base = new URL(request.url);
    const [r, c] = await Promise.all(['/hub/mcp/index.json', '/cli/skilo.mjs'].map(path => env.ASSETS.fetch(new Request(new URL(path, base)))));
    if (!r.ok) throw new Error('Catalog unavailable');
    const index = await r.json();
    if (!index.types?.skill || !Array.isArray(index.tools)) throw new Error('Invalid catalog');
    const sample = await env.ASSETS.fetch(new Request(new URL('/hub/items/0026.json', base)));
    if (!sample.ok || !(await sample.json())['01-skill-skills-pdf-skill-md']) throw new Error('Catalog shard unavailable');
    const cli = c.ok && (await c.text()).includes("const VERSION = '1.2.0'");
    return new Response(JSON.stringify({ status: 'ok', server: 'skilo', version: '2.0.0', transport: 'streamable-http', authentication: 'none', tools: 15,
      catalog: { skills: index.types.skill, scan_version: index.scan_version }, checked_at: new Date().toISOString(), latency_ms: Date.now() - started,
      cli: { download_available: cli, version: cli ? '1.2.0' : null, url: cli ? 'https://skilo.site/cli/skilo.mjs' : null, npm: { available: false, checked_at: '2026-12-03', reason: 'Registry returned 404; no npx skilo command is advertised. Reverify package ownership before enabling npm.' } },
      rate_limit: env.MCP_RATE_LIMITER ? 'cloudflare-per-location' : 'isolate-fallback', analytics: env.MCP_ANALYTICS ? 'aggregate-tool-metrics' : 'disabled' }), { headers: cors });
  } catch {
    return new Response(JSON.stringify({ status: 'unavailable', checked_at: new Date().toISOString() }), { status: 503, headers: cors });
  }
}
// Per-request deduplication and Cloudflare edge caching. A hard budget prevents catalog fan-out abuse.
export function cachedAssets(binding) {
  const memo = new Map(); let reads = 0;
  return { fetch(request) {
    const key = request.url;
    if (memo.has(key)) return memo.get(key).then(r => r.clone());
    if (++reads > 45) throw new Error('Catalog read budget exceeded');
    const pending = (async () => {
      const cache = globalThis.caches?.default;
      const hit = cache && await cache.match(request);
      if (hit) return hit;
      const response = await binding.fetch(request);
      if (response.ok && cache && new URL(key).pathname.startsWith('/hub/')) {
        const headers = new Headers(response.headers); headers.set('Cache-Control', 'public, max-age=60');
        const stored = new Response(await response.arrayBuffer(), { status: response.status, headers });
        await cache.put(request, stored.clone()); return stored;
      }
      return response;
    })();
    memo.set(key, pending);
    return pending.then(r => r.clone());
  } };
}
