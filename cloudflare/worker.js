// Skilo on Cloudflare Workers (skilo.site).
//
// The static site (Astro build + hub data) is served from the repository root by the ASSETS binding.
// This Worker:
//   1. redirects old GitHub Pages style links (/code-to-motion/...) to the same path without the prefix;
//   2. redirects the old query-string item page (/item/?id=…) to the item's own URL (/i/<id>/);
//   3. renders /i/<id>/ for every item in the hub: it reads the item from its data shard
//      (/hub/items/NNNN.json, shard = FNV-1a(id) % 1024), fills the page template (/i/index.html)
//      with the title, description, canonical URL, Open Graph tags, JSON-LD and a server-rendered copy
//      of the item, so search engines get real HTML without a static file per item (Cloudflare's free
//      plan allows 20,000 static files per deployment; the hub has more items than that);
//   4. caches rendered item pages (Cache API, keyed by the template and shard versions);
//   5. serves the read-only Skilo MCP server on /mcp (cloudflare/mcp.js);
//   6. sets security headers on the pages it renders (static files get theirs from _headers).
// Imported content is untrusted: everything is HTML-escaped before it goes into the page, and the
// small Markdown renderer below only produces its own tags.

const PREFIX = '/code-to-motion';
const SITE = 'https://skilo.site';
import { shardOf, SHARDS } from './shard.js';
import { handleMcp } from './mcp.js';
import { handleCopilotRuntime } from './assistant.js';
export { shardOf };
const ID_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Minimal, safe Markdown → HTML (headings, lists, code, quotes, paragraphs, inline code/bold/links).
export function md(src) {
  const lines = String(src || '').replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
  const out = [];
  let para = [], list = null, inCode = false, code = [];
  const inline = (t) => esc(t)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, a, h) => `<a href="${h}" rel="nofollow ugc noopener" target="_blank">${a}</a>`)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  const flush = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
    if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`); list = null; }
  };
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  for (let k = 0; k < lines.length; k++) {
    const line = lines[k];
    // GitHub-style table: a | row followed by a |---|---| separator row
    if (!inCode && /^\s*\|.*\|\s*$/.test(line) && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[k + 1] || '')) {
      flush();
      const head = cells(line); const rows = [];
      k += 2;
      while (k < lines.length && /^\s*\|.*\|\s*$/.test(lines[k])) { rows.push(cells(lines[k])); k++; }
      k--;
      out.push(`<div class="hub-table-wrap"><table class="hub-table"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*```/.test(line)) {
      if (inCode) { out.push(`<pre dir="ltr"><code>${esc(code.join('\n'))}</code></pre>`); code = []; inCode = false; }
      else { flush(); inCode = true; }
      continue;
    }
    if (inCode) { code.push(line); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flush(); const n = Math.min(h[1].length + 1, 6); out.push(`<h${n}>${inline(h[2])}</h${n}>`); continue; }
    const li = line.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/);
    if (li) {
      if (para.length) flush();
      const tag = li[1] ? 'ul' : 'ol';
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
      list.items.push(li[3]); continue;
    }
    if (/^\s*>/.test(line)) { flush(); out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ''))}</blockquote>`); continue; }
    if (!line.trim()) { flush(); continue; }
    if (/^\s*<[^>]+>\s*$/.test(line)) continue;           // raw HTML lines are dropped
    if (list) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }
    para.push(line.trim());
  }
  if (inCode) out.push(`<pre dir="ltr"><code>${esc(code.join('\n'))}</code></pre>`);
  flush();
  return out.join('\n');
}

const TYPE = {
  skill: ['Skill', 'سكل'], prompt: ['Prompt', 'برومبت'], agent: ['Agent', 'إيجنت'], mcp: ['MCP server', 'خادم MCP'], command: ['Command', 'أمر'],
  plugin: ['Plugin', 'بلقن'], hook: ['Hook', 'هوك'], setting: ['Setting', 'إعداد'], instruction: ['Instructions', 'تعليمات'], workflow: ['Workflow', 'سير عمل'],
  tool: ['Tool / library', 'أداة / مكتبة'], mod: ['Mod', 'مود'], loop: ['Loop', 'لوب'], template: ['Template', 'قالب'],
  example: ['Example', 'مثال'], tutorial: ['Tutorial', 'درس'], power: ['Power (Kiro)', 'باور (Kiro)'],
};
// Display names of the AI tools in an item's compat list (ids as in hub/meta.json "tools").
const TOOL_NAMES = { 'claude-code': 'Claude Code', claude: 'Claude (app)', codex: 'OpenAI Codex', chatgpt: 'ChatGPT', 'gemini-cli': 'Gemini CLI',
  cursor: 'Cursor', copilot: 'GitHub Copilot / VS Code', opencode: 'OpenCode', amp: 'Amp', roo: 'Roo Code', kiro: 'Kiro', goose: 'Goose',
  junie: 'Junie', trae: 'TRAE', cline: 'Cline', continue: 'Continue', antigravity: 'Antigravity', windsurf: 'Windsurf', augment: 'Augment Code',
  'qwen-code': 'Qwen Code', aider: 'Aider', flowise: 'Flowise', crewai: 'CrewAI' };
const TYPE_PATH = { skill: 'skills', agent: 'agents', command: 'commands', mcp: 'mcp-servers', plugin: 'plugins', hook: 'hooks', workflow: 'workflows',
  prompt: 'prompts', setting: 'settings', instruction: 'instructions', template: 'templates', tool: 'tools', example: 'examples', tutorial: 'tutorials', power: 'powers' };

function installText(it) {
  const i = it.install || {};
  if (i.npx_skills) return `npx skills add ${i.npx_skills.repo} --skill ${i.npx_skills.skill}`;
  if (i.mcp && i.mcp.command) return [i.mcp.command, ...(i.mcp.args || [])].join(' ');
  if (i.mcp && i.mcp.url) return i.mcp.url;
  if (i.claude_plugin) return `/plugin install ${i.claude_plugin.name}@${i.claude_plugin.marketplace}`;
  if (i.fabric) return `fabric --pattern ${i.fabric}`;
  return '';
}

export function renderItem(it) {
  const t = TYPE[it.type] || [it.type, it.type];
  const name = it.title || it.name;
  const parts = [];
  parts.push(`<nav class="hub-crumbs" aria-label="Breadcrumb"><a href="/explore/">استكشف</a><span aria-hidden="true">/</span><a href="/${TYPE_PATH[it.type] || 'explore'}/">${esc(t[1])}</a></nav>`);
  parts.push(`<header class="hub-item-head"><div><h1 dir="auto">${esc(name)}</h1>`);
  if (it.ar) parts.push(`<p class="hub-item-desc" dir="rtl" lang="ar">${esc(it.ar)}</p>`);
  // With an Arabic description the original English one is folded under «الوصف الأصلي»
  if (it.ar && it.description) parts.push(`<details class="hub-orig"><summary>الوصف الأصلي</summary><p class="hub-item-desc" dir="ltr" lang="en">${esc(it.description)}</p></details>`);
  else parts.push(`<p class="hub-item-desc" dir="auto" lang="en">${esc(it.description || '')}</p>`);
  const tags = (it.tags || []).slice(0, 8).map((x) => `<a class="hub-tag" rel="nofollow" href="/explore/?q=${encodeURIComponent(x)}">${esc(x)}</a>`).join('');
  parts.push(`<p class="hub-tags"><span class="hub-badge">${esc(t[0])} · ${esc(t[1])}</span>${it.deprecated ? '<span class="hub-badge hub-badge-warn">متوقف في المصدر</span>' : ''}${tags}</p></div></header>`);
  if (it.caution && it.caution.length) parts.push(`<div class="hub-warn" role="note"><strong>انتبه قبل الاستخدام:</strong> ${esc(it.caution.join(' · '))}.</div>`);
  const inst = installText(it);
  if (inst) parts.push(`<section class="hub-panel"><h2>التثبيت</h2><div class="hub-code${inst.includes("\n") ? "" : " hub-code-line"}"><pre dir="ltr" tabindex="0"><code>${esc(inst)}</code></pre></div></section>`);
  const compat = Object.entries(it.compat || {}).filter(([, v]) => v === 'native' || v === 'compatible');
  if (compat.length) parts.push(`<section class="hub-panel"><h2>يشتغل مع</h2><p dir="ltr">${compat.map(([k, v]) => `${esc(TOOL_NAMES[k] || k)}${v === 'compatible' ? ' (compatible)' : ''}`).join(' · ')}</p></section>`);
  if (it.content && it.type !== 'workflow') parts.push(`<section class="hub-panel"><h2>المحتوى</h2><div class="markdown-body hub-md" dir="auto" lang="en">${md(it.content.slice(0, 40000))}</div></section>`);
  else parts.push(`<section class="hub-panel"><p class="hub-muted">رخصة هذا العنصر ما تسمح لـ Skilo بإعادة نشر محتواه، فتلقى هنا وصفه ورابط مصدره بس.</p></section>`);
  parts.push(`<section class="hub-panel hub-facts"><h2>المصدر والرخصة</h2><dl><dt>المصدر</dt><dd><a href="/sources/${esc(it.source.id)}/">${esc(it.source.name)}</a></dd>` +
    `<dt>الأصل</dt><dd><a href="${esc(it.source.url)}" rel="noopener nofollow" dir="ltr">${esc(it.source.repo ? `${it.source.repo}/${it.source.path || ''}` : it.source.url)}</a></dd>` +
    `<dt>الرخصة</dt><dd dir="ltr">${esc(it.license?.spdx || 'Unknown')}</dd></dl></section>`);
  // What Skilo itself adds on top of the source: the checks it ran, in words (unique to this page)
  const SCAN = { clean: 'ما لقى الفحص أي نمط خطر', warn: 'الفحص لقى شي يستاهل تقراه قبل الاستخدام', blocked: 'محظور من الفحص', unscanned: 'ما انفحص' };
  const sc = (it.scan && it.scan.s) || 'unscanned';
  const facts = [`<dt>الفحص الأمني</dt><dd>${esc(SCAN[sc] || SCAN.unscanned)}</dd>`,
    `<dt>ينثبت في</dt><dd>${compat.length ? `${compat.length} أداة ذكاء اصطناعي` : 'استخدمه من مصدره'}</dd>`,
    `<dt>النص كامل في Skilo</dt><dd>${it.content ? 'نعم، حسب رخصته' : 'لا، الوصف ورابط المصدر بس'}</dd>`];
  if (typeof it.source?.stars === 'number') facts.push(`<dt>نجوم المستودع</dt><dd>${it.source.stars.toLocaleString('en-US')}</dd>`);
  if (it.updated) facts.push(`<dt>آخر تحديث شفناه</dt><dd dir="ltr">${esc(String(it.updated).slice(0, 10))}</dd>`);
  parts.push(`<section class="hub-panel hub-facts"><h2>وش فحص Skilo</h2><dl>${facts.join('')}</dl><p class="hub-small"><a href="/docs/security-scan/">كيف يشتغل الفحص</a></p></section>`);
  if (Array.isArray(it.topics) && it.topics.length) parts.push(`<section class="hub-panel"><h2>المواضيع</h2><p class="hub-tags">${it.topics.map((x) => `<a class="hub-tag" href="/topics/${encodeURIComponent(x[0])}/">${esc(x[1])} · <span lang="ar" dir="rtl">${esc(x[2])}</span></a>`).join('')}</p></section>`);
  if (Array.isArray(it.related) && it.related.length) parts.push(`<section class="hub-panel"><h2>عناصر مشابهة</h2><ul class="hub-related">${it.related.slice(0, 6).map((r) => `<li><a href="/i/${encodeURIComponent(r.id)}/"><b dir="auto">${esc(r.n)}</b>${r.d ? `<span class="hub-related-d" dir="auto">${esc(r.d)}</span>` : ''}</a></li>`).join('')}</ul></section>`);
  return parts.join('\n');
}

function jsonLd(it, url) {
  const t = TYPE[it.type] || [it.type];
  const learning = it.type === 'tutorial' || it.type === 'example';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': learning ? 'LearningResource' : 'SoftwareSourceCode',
        name: it.title || it.name, description: it.ar || it.description || undefined, url,
        ...(learning ? { learningResourceType: t[0] } : { codeRepository: it.source.url, programmingLanguage: undefined }),
        license: it.license?.spdx && !/Unknown|See /.test(it.license.spdx) ? it.license.spdx : undefined,
        isBasedOn: it.source.url, keywords: (it.tags || []).join(', ') || undefined,
        provider: { '@type': 'Organization', name: it.source.name },
        isPartOf: { '@type': 'WebSite', name: 'Skilo', url: SITE },
        inLanguage: it.ar ? ['en', 'ar'] : 'en',
        datePublished: it.first_seen || undefined, dateModified: it.updated || undefined,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'استكشف', item: `${SITE}/explore/` },
          { '@type': 'ListItem', position: 2, name: t[1] || t[0], item: `${SITE}/${TYPE_PATH[it.type] || 'explore'}/` },
          { '@type': 'ListItem', position: 3, name: it.title || it.name, item: url },
        ],
      },
    ],
  };
}

const safeJSON = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// share image per item type (og/t-<type>.png, made by site-src/scripts/gen-og.py); other types keep the site image
const OG_TYPES = new Set(['skill', 'agent', 'mcp', 'command', 'hook', 'prompt', 'plugin', 'workflow', 'instruction', 'mod', 'setting', 'template']);

export function fillTemplate(tpl, it) {
  const url = `${SITE}/i/${it.id}/`;
  const t = TYPE[it.type] || [it.type, it.type];
  const title = `${it.title || it.name} — ${t[1]} · Skilo`;
  const desc = ([it.ar, it.description].filter(Boolean).join(' ') || `${it.title || it.name} from ${it.source.name}.`).replace(/\s+/g, ' ').slice(0, 158);
  // Function replacements: a string replacement would treat "$&", "$'" and "$`" inside item content as patterns
  // (esc() turns a quote into &quot;, so any "$\"" in a skill becomes "$&quot;" and re-inserts the token).
  const lit = (v) => () => v;
  let html = tpl
    .replaceAll('SKILOTITLETOKEN', lit(esc(title)))
    .replaceAll('SKILODESCTOKEN', lit(esc(desc)))
    .replaceAll('SKILOIDTOKEN', lit(it.id))
    .replace('SKILOSSRTOKEN', lit(renderItem(it)))
    .replace('SKILOJSONTOKEN', lit(safeJSON(it)))
    .replace('SKILOLDTOKEN', lit(safeJSON(jsonLd(it, url))));
  if (OG_TYPES.has(it.type)) html = html.replaceAll(`${SITE}/og/site.png`, `${SITE}/og/t-${it.type}.png`);
  // A near-copy of another item (same skill mirrored in another folder or source) points search engines at the
  // kept page with rel=canonical instead of noindex, so Google does not have to pick a canonical itself.
  const canon = typeof it.canon === 'string' && ID_RE.test(it.canon) && it.canon !== it.id ? it.canon : '';
  if (!it.static && !canon) html = html.replace('<head>', '<head><meta name="robots" content="noindex, follow">');
  if (canon) html = html.replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${SITE}/i/${canon}/"`);
  if (it.local_page && it.source.url?.startsWith('/')) html = html.replace(/<link rel="canonical" href="[^"]*"/, lit(`<link rel="canonical" href="${SITE}${esc(it.source.url)}"`));
  return html;
}

function withHeaders(res, extra = {}) {
  const r = new Response(res.body, res);
  r.headers.set('X-Content-Type-Options', 'nosniff');
  if (/^text\/html/i.test(r.headers.get('content-type') || '')) {
    r.headers.set('X-Frame-Options', 'DENY');
    r.headers.set('Content-Security-Policy', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://challenges.cloudflare.com https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https: wss:; frame-src 'self' https:; media-src 'self' blob: https:; worker-src 'self' blob:; form-action 'self' https://tally.so; manifest-src 'self'");
  }
  r.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  r.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  r.headers.set('Strict-Transport-Security', 'max-age=31536000');
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  return r;
}

async function notFound(env, url) {
  const res = await env.ASSETS.fetch(new Request(new URL('/404.html', url)));
  return withHeaders(new Response(res.body, { status: 404, headers: res.headers }), { 'Cache-Control': 'no-store' });
}

async function itemPage(request, env, ctx, url, id) {
  const shard = shardOf(id);
  const [tplRes, shardRes] = await Promise.all([
    env.ASSETS.fetch(new Request(new URL('/i/', url))),
    env.ASSETS.fetch(new Request(new URL(`/hub/items/${String(shard).padStart(4, '0')}.json`, url))),
  ]);
  if (!tplRes.ok || !shardRes.ok) return notFound(env, url);
  const v = `${tplRes.headers.get('etag') || ''}|${shardRes.headers.get('etag') || ''}`.replace(/[^\w|-]/g, '');
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(`${url.origin}/i/${id}/?v=${encodeURIComponent(v)}`);
  if (cache) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  const data = await shardRes.json();
  const it = data[id];
  if (!it) {
    // adobe/skills moved from source 59 to source 95 (2026-12-02): keep the old item links working
    if (/^59-(skill|plugin|agent)-/.test(id)) return Response.redirect(`${url.origin}/i/95-${id.slice(3)}/`, 301);
    return notFound(env, url);
  }
  const html = fillTemplate(await tplRes.text(), it);
  const res = withHeaders(new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    { 'Cache-Control': 'public, max-age=300, s-maxage=3600', 'X-Skilo-Shard': String(shard) });
  if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    // Plain-http requests that reach the Worker go to https (one canonical address per page for search engines).
    { const u = new URL(request.url); if (u.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) { u.protocol = 'https:'; return Response.redirect(u.toString(), 301); } }
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === PREFIX || p.startsWith(PREFIX + '/')) {
      url.pathname = p.slice(PREFIX.length) || '/';
      return Response.redirect(url.toString(), 301);
    }
    if (p === '/mcp' || p === '/mcp/' || p === '/mcp/health') return handleMcp(request, env);
    if (p === '/api/assistant' || p === '/api/copilotkit' || p.startsWith('/api/copilotkit/')) return handleCopilotRuntime(request, env, ctx);
    if ((p === '/item/' || p === '/item') && url.searchParams.get('id')) {
      const id = url.searchParams.get('id').toLowerCase();
      if (ID_RE.test(id)) return Response.redirect(`${url.origin}/i/${id}/`, 301);
    }
    const m = p.match(/^\/i\/([^/]+)(\/?)$/);
    if (m && (request.method === 'GET' || request.method === 'HEAD')) {
      let id;
      try { id = decodeURIComponent(m[1]); } catch { return notFound(env, url); }   // malformed %-escape
      if (!ID_RE.test(id)) return notFound(env, url);
      if (!m[2]) return Response.redirect(`${url.origin}/i/${id}/`, 301);
      return itemPage(request, env, ctx, url, id);
    }
    if (p === '/i' || p === '/i/') return Response.redirect(`${url.origin}/explore/`, 302);
    // the old catalog list of MCP integrations moved to the hub page (component pages keep their URLs)
    if (p === '/mcps' || p === '/mcps/') return Response.redirect(`${url.origin}/mcp-servers/`, 301);

    const res = await env.ASSETS.fetch(request);
    if (res.ok && p.startsWith('/_astro/')) return withHeaders(res, { 'Cache-Control': 'public, max-age=31536000, immutable' });
    if (res.ok && p.startsWith('/hub/')) return withHeaders(res, { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400' });
    if ((res.headers.get('content-type') || '').includes('text/html')) return withHeaders(res);
    return res;
  },
};
