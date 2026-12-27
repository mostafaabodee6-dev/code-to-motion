import fs from 'node:fs';
// Worker tests (node --test tests/worker.test.mjs): routing, item pages, escaping, SEO tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { shardOf, md, esc, fillTemplate, renderItem } from '../cloudflare/worker.js';
import { ASSETS } from './serve.mjs';

const env = { ASSETS };
const get = (p) => worker.fetch(new Request('http://localhost' + p), env, { waitUntil() {} });

test('shard function matches the sync engine', () => {
  assert.equal(shardOf('01-skill-skills-pdf-skill-md'), 26);
});

test('markdown renderer escapes HTML and drops scripts and javascript: links', () => {
  const out = md('# T\n<script>alert(1)</script>\n[x](javascript:alert(1)) [ok](https://e.com)\n<img src=x onerror=alert(1)>');
  assert.ok(!/<script/i.test(out));
  assert.ok(!/onerror=/.test(out) || /&lt;img/.test(out));
  assert.ok(!/href="javascript/i.test(out));
  assert.match(out, /href="https:\/\/e\.com"/);
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});

test('template is filled and item JSON cannot close its script tag', () => {
  const it = { id: 'a-b', type: 'skill', name: 'n', title: 'T</script><b>', description: 'd', tags: [], compat: {}, install: {}, content: null,
    source: { id: '01', name: 'S', repo: 'o/r', path: 'p', url: 'https://github.com/o/r' }, license: { spdx: 'MIT' }, static: false };
  const html = fillTemplate('<html><head><title>SKILOTITLETOKEN</title><link rel="canonical" href="https://skilo.site/i/SKILOIDTOKEN/"></head><body>SKILOSSRTOKEN<script type="application/json">SKILOJSONTOKEN</script><script type="application/ld+json">SKILOLDTOKEN</script></body></html>', it);
  assert.ok(!html.includes('TOKEN'));
  assert.ok(html.includes('href="https://skilo.site/i/a-b/"'));
  assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
  assert.equal((html.match(/<\/script>/g) || []).length, 2);
  assert.ok(renderItem(it).includes('T&lt;/script&gt;&lt;b&gt;'));
});

test('dollar patterns in item content are kept as text, not as replacement patterns', () => {
  const it = { id: 'a-b', type: 'skill', name: 'n', title: 'Cost $& and $\' and $` and $1', description: 'Run "$"HOME" then $$', tags: [], compat: {}, install: {},
    content: 'echo "$"PATH" $& $\' $`', source: { id: '01', name: 'S', repo: 'o/r', path: 'p', url: 'https://github.com/o/r' }, license: { spdx: 'MIT' }, static: true };
  const tpl = '<html><head><title>SKILOTITLETOKEN</title><meta name="description" content="SKILODESCTOKEN"></head><body>SKILOSSRTOKEN<script type="application/json">SKILOJSONTOKEN</script><script type="application/ld+json">SKILOLDTOKEN</script></body></html>';
  const html = fillTemplate(tpl, it);
  assert.ok(!html.includes('TOKEN'));
  assert.equal((html.match(/<title>/g) || []).length, 1);
  assert.equal((html.match(/<body>/g) || []).length, 1);
  assert.ok(html.includes('$&amp; and $'));
  assert.equal(JSON.parse(html.match(/<script type="application\/json">([\s\S]*?)<\/script>/)[1]).content, it.content);
});

test('item pages use a share image for their type', () => {
  const base = { id: 'a-b', name: 'n', title: 'T', description: 'd', tags: [], compat: {}, install: {}, content: null,
    source: { id: '01', name: 'S', repo: 'o/r', path: 'p', url: 'https://github.com/o/r' }, license: { spdx: 'MIT' }, static: true };
  const tpl = '<head><meta property="og:image" content="https://skilo.site/og/site.png"><meta name="twitter:image" content="https://skilo.site/og/site.png"></head>SKILOSSRTOKEN';
  const mcp = fillTemplate(tpl, { ...base, type: 'mcp' });
  assert.equal((mcp.match(/og\/t-mcp\.png/g) || []).length, 2); assert.ok(!mcp.includes('og/site.png'));
  assert.ok(fs.existsSync(new URL('../og/t-mcp.png', import.meta.url)));
  assert.ok(fillTemplate(tpl, { ...base, type: 'tutorial' }).includes('og/site.png'));
});

test('routes', async () => {
  let r = await get('/code-to-motion/explore/');
  assert.equal(r.status, 301); assert.equal(new URL(r.headers.get('location')).pathname, '/explore/');
  r = await get('/item/?id=01-skill-skills-pdf-skill-md&h=3');
  assert.equal(r.status, 301); assert.equal(new URL(r.headers.get('location')).pathname, '/i/01-skill-skills-pdf-skill-md/');
  r = await get('/mcps/');
  assert.equal(r.status, 301);
  r = await get('/i/not-a-real-item-xyz/');
  assert.equal(r.status, 404);
  r = await get('/i/BAD%20ID/');
  assert.equal(r.status, 404);
});

test('item page has real HTML, canonical, Open Graph and JSON-LD', async () => {
  const r = await get('/i/01-skill-skills-pdf-skill-md/');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<title>PDF Processing Guide — سكل · Skilo<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/skilo\.site\/i\/01-skill-skills-pdf-skill-md\/"/);
  assert.match(html, /<meta property="og:title"/);
  assert.match(html, /"@type":"SoftwareSourceCode"/);
  assert.match(html, /<h1 dir="auto">PDF Processing Guide<\/h1>/);
  assert.ok(!/TOKEN/.test(html));
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(r.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);
  assert.match(r.headers.get('content-security-policy') || '', /object-src 'none'/);
});

test('item Markdown tables render as tables, and the English description folds under an Arabic one', async () => {
  const { md, renderItem } = await import('../cloudflare/worker.js');
  const t = md('| File | Purpose |\n|------|---------|\n| `SKILL.md` | This file |\n\nafter');
  assert.match(t, /<table class="hub-table"><thead><tr><th>File<\/th><th>Purpose<\/th><\/tr><\/thead><tbody><tr><td><code>SKILL.md<\/code><\/td><td>This file<\/td><\/tr><\/tbody><\/table>/);
  assert.match(t, /<p>after<\/p>/);
  const it = { id: 'a-b', type: 'skill', name: 'n', title: 'T', description: 'English text', ar: 'نص عربي', tags: [], compat: { 'claude-code': 'native' }, install: {}, content: null,
    source: { id: '01', name: 'S', url: 'https://example.com' }, license: { spdx: 'MIT' } };
  const h = renderItem(it);
  assert.match(h, /<details class="hub-orig"><summary>الوصف الأصلي<\/summary>/);
  assert.match(h, /Claude Code/);
});

// Skilo MCP server (/mcp): JSON-RPC over HTTP, read-only tools
const rpc = (body, method = 'POST') => worker.fetch(new Request('http://localhost/mcp', {
  method, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: method === 'POST' ? JSON.stringify(body) : undefined }), env, { waitUntil() {} });

test('mcp: handshake, tools/list and notifications', async () => {
  let r = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  let j = await r.json();
  assert.equal(j.result.protocolVersion, '2025-06-18'); assert.equal(j.result.serverInfo.name, 'skilo'); assert.ok(j.result.capabilities.tools);
  r = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(r.status, 202);
  j = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json();
  const names = j.result.tools.map((t) => t.name).sort();
  assert.equal(names.length, 15);
  assert.ok(['search_skills', 'recommend_skills', 'get_skill', 'check_compatibility', 'scan_skill', 'install_plan', 'search_agents', 'search_prompts', 'check_updates'].every(n => names.includes(n)));
  assert.ok(j.result.tools.every((t) => t.annotations.readOnlyHint === true));
  j = await (await rpc({ jsonrpc: '2.0', id: 3, method: 'nope' })).json();
  assert.equal(j.error.code, -32601);
  r = await rpc('{bad', 'POST');
  assert.ok([400].includes(r.status) || (await r.json()).error);
});

test('mcp: search, get, scan report and install plan', async () => {
  const call = async (name, args) => (await (await rpc({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name, arguments: args } })).json()).result;
  let res = await call('search_resources', { query: 'pdf', type: 'skill', limit: 5 });
  assert.equal(res.isError, false);
  assert.ok(res.structuredContent.results.length > 0 && res.structuredContent.results.length <= 5);
  assert.ok(res.structuredContent.results.every((x) => x.type === 'skill'));
  const id = '01-skill-skills-pdf-skill-md';
  res = await call('get_resource', { id });
  assert.equal(res.structuredContent.id, id); assert.match(String(res.structuredContent.content), /characters/);
  res = await call('get_security_report', { id });
  assert.ok(['clean', 'warn', 'unscanned'].includes(res.structuredContent.status));
  res = await call('get_install_plan', { id, tool: 'claude-code' });
  assert.ok('installable' in res.structuredContent);
  res = await call('get_resource', { id: '../../etc/passwd' });
  assert.equal(res.isError, true);
  res = await call('search_resources', { query: 'x'.repeat(500) });
  assert.equal(res.isError, true);
});

test('a near-copy points its canonical at the kept item and is not noindex', () => {
  const it = { id: 'a-b', canon: 'c-d', type: 'skill', name: 'n', title: 'T', description: 'd', tags: [], compat: {}, install: {}, content: null,
    source: { id: '01', name: 'S', repo: 'o/r', path: 'p', url: 'https://github.com/o/r' }, license: { spdx: 'MIT' }, static: false };
  const tpl = '<html><head><title>SKILOTITLETOKEN</title><link rel="canonical" href="https://skilo.site/i/SKILOIDTOKEN/"></head><body>SKILOSSRTOKEN<script type="application/json">SKILOJSONTOKEN</script><script type="application/ld+json">SKILOLDTOKEN</script></body></html>';
  let html = fillTemplate(tpl, it);
  assert.ok(html.includes('<link rel="canonical" href="https://skilo.site/i/c-d/"'));
  assert.ok(!html.includes('noindex'));
  html = fillTemplate(tpl, { ...it, canon: 'BAD ID"><x' });
  assert.ok(html.includes('<link rel="canonical" href="https://skilo.site/i/a-b/"'));
  assert.ok(html.includes('noindex'));
});

test('a malformed percent-escape in an item link is a 404, not a crash', async () => {
  const env = { ASSETS: { fetch: async () => new Response('missing', { status: 404 }) } };
  const res = await worker.fetch(new Request('https://skilo.site/i/%ZZ/'), env, { waitUntil() {} });
  assert.equal(res.status, 404);
});
