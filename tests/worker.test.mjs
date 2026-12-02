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
  assert.match(html, /<title>PDF Processing Guide — Skill · Skilo<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/skilo\.site\/i\/01-skill-skills-pdf-skill-md\/"/);
  assert.match(html, /<meta property="og:title"/);
  assert.match(html, /"@type":"SoftwareSourceCode"/);
  assert.match(html, /<h1 dir="auto">PDF Processing Guide<\/h1>/);
  assert.ok(!/TOKEN/.test(html));
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});
