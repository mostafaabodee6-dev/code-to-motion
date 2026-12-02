// Production smoke test: talks to the live site with the official MCP SDK client and plain fetch.
// Usage: node tests/prod/smoke.mjs [https://skilo.site]   (needs @modelcontextprotocol/sdk installed next to this file)
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const BASE = (process.argv[2] || 'https://skilo.site').replace(/\/$/, '');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); else console.log('ok', m); };
const get = async (p) => { const r = await fetch(BASE + p, { redirect: 'manual' }); return { s: r.status, h: r.headers, t: r.status < 300 ? await r.text() : '' }; };

// pages and files
for (const [p, needle] of [['/', 'Skilo'], ['/best/', 'Best'], ['/new/', 'new'], ['/arabic/', 'ar'], ['/docs/mcp/', '/mcp'],
  ['/new/rss.xml', '<rss'], ['/cli/skilo.mjs', "const VERSION"], ['/sitemap.xml', '<sitemapindex'], ['/robots.txt', 'Sitemap:'],
  ['/i/01-skill-skills-pdf-skill-md/', 'application/ld+json']]) {
  const r = await get(p); ok(r.s === 200 && r.t.includes(needle), `${p} → ${r.s}`);
}
const old = await get('/code-to-motion/'); ok([301, 302, 308].includes(old.s), `old link /code-to-motion/ redirects (${old.s})`);

// MCP with the official SDK client
const c = new Client({ name: 'skilo-prod-smoke', version: '1.0.0' });
await c.connect(new StreamableHTTPClientTransport(new URL(BASE + '/mcp')));
ok(c.getServerVersion()?.name === 'skilo', 'mcp initialize');
const tools = (await c.listTools()).tools.map((t) => t.name).sort();
ok(['get_compatibility', 'get_install_plan', 'get_resource', 'get_security_report', 'list_categories', 'search_resources'].every((t) => tools.includes(t)), `mcp tools: ${tools.join(',')}`);
const s = await c.callTool({ name: 'search_resources', arguments: { query: 'pdf', limit: 3 } });
const first = s.structuredContent?.results?.[0];
ok(first?.id, `mcp search_resources → ${first?.id}`);
const g = await c.callTool({ name: 'get_resource', arguments: { id: first.id } });
ok(g.structuredContent?.id === first.id, 'mcp get_resource');
const sec = await c.callTool({ name: 'get_security_report', arguments: { id: first.id } });
ok(typeof sec.structuredContent?.status === 'string', `mcp get_security_report → ${sec.structuredContent?.status}`);
const bad = await c.callTool({ name: 'get_resource', arguments: { id: '../../etc/passwd' } });
ok(bad.isError === true, 'mcp rejects a bad id');
await c.close();

if (fails.length) { console.error('FAILED:\n' + fails.join('\n')); process.exit(1); }
console.log(`production smoke ok (${BASE})`);
