import mineItems from '../data/mine.json';
import { canonicalTwin } from '../lib/component-seo';
import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import { hubJSON } from '../lib/hub-build';
const hubGoalIds = () => hubJSON<{ id: string }[]>('goals.json', []).map((g) => g.id);

export const prerender = true;

const SITE = 'https://skilo.site';

interface UrlOpts {
  priority?: string;
  changefreq?: string;
  lastmod?: string;
}

// Paths come from files on disk and the catalog: escape them so a file name
// can never inject markup into the XML.
function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// lastmod only where a real date exists (the component's last commit):
// Google ignores lastmod altogether when every URL claims to change daily.
function buildUrl(loc: string, opts: UrlOpts = {}): string {
  const { priority = '0.5', changefreq = 'weekly', lastmod } = opts;
  return `  <url>
    <loc>${xmlEscape(SITE + loc)}</loc>
${lastmod ? `    <lastmod>${xmlEscape(lastmod)}</lastmod>\n` : ''}    <changefreq>${xmlEscape(changefreq)}</changefreq>
    <priority>${xmlEscape(priority)}</priority>
  </url>`;
}

// Date of the component's last commit, from its content file (written by
// scripts/generate_components_json.py).
function lastCommitDate(type: string, slug: string): string | undefined {
  const meta = safeReadJson<{ meta?: { lastCommit?: { date?: string } } }>(
    path.join('component-content', type, `${slug}.json`),
    {}
  );
  const date = meta.meta?.lastCommit?.date;
  return date ? date.slice(0, 10) : undefined;
}

// Blog articles are src/blog/{slug}/index.html, rendered at /blog/{slug}/ by
// src/pages/blog/[slug].astro. Listed from disk, so an article missing from
// blog-articles.json is still in the sitemap.
function blogPaths(): string[] {
  const dir = path.join(process.cwd(), 'src', 'blog');
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'index.html')))
    .map((e) => `/blog/${e.name}/`)
    .sort();
}

function safeReadJson<T>(relPath: string, fallback: T): T {
  try {
    const full = path.join(process.cwd(), 'public', relPath);
    return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
  } catch {
    return fallback;
  }
}

export const GET: APIRoute = () => {
  const components = safeReadJson<Record<string, Array<{ path: string; name?: string; description?: string | null }>>>(
    'components.json',
    {}
  );
  const plugins = safeReadJson<Array<{ slug: string }>>('plugins.json', []);

  const urls: string[] = [];

  urls.push(buildUrl('/', { priority: '1.0', changefreq: 'daily' }));
  urls.push(buildUrl('/plugins/', { priority: '0.9', changefreq: 'weekly' }));
  urls.push(buildUrl('/leaderboard/', { priority: '0.7', changefreq: 'daily' }));
  urls.push(buildUrl('/about/', { priority: '0.5', changefreq: 'monthly' }));
  urls.push(buildUrl('/start/', { priority: '0.8', changefreq: 'monthly' }));
  urls.push(buildUrl('/mine/', { priority: '0.9', changefreq: 'weekly' }));
  urls.push(buildUrl('/suggest/', { priority: '0.4', changefreq: 'yearly' }));
  for (const m of mineItems) urls.push(buildUrl(`/mine/${m.kind}/${m.slug}/`, { priority: '0.8', changefreq: 'monthly' }));
  urls.push(buildUrl('/developers/catalog-api/', { priority: '0.4', changefreq: 'monthly' }));

  // content type pages built on the hub (src/components/HubTypeIndex.astro); /rules/ is canonical to /instructions/
  for (const type of ['skills', 'agents', 'commands', 'mcp-servers', 'hooks', 'settings', 'instructions', 'templates', 'extensions', 'tools', 'examples', 'tutorials', 'powers', 'arabic', 'mods', 'loops']) {
    urls.push(buildUrl(`/${type}/`, { priority: '0.9', changefreq: 'daily' }));
  }


  for (const p of ['/explore/', '/categories/', '/collections/', '/originals/', '/prompts/', '/workflows/', '/prompt-builder/', '/sources/', '/docs/', '/faq/', '/changelog/', '/licenses/', '/privacy/', '/terms/']) {
    urls.push(buildUrl(p, { priority: p === '/explore/' ? '0.9' : '0.6', changefreq: ['/explore/', '/sources/', '/collections/'].includes(p) ? 'daily' : 'monthly' }));
  }
  for (const g of hubGoalIds()) urls.push(buildUrl(`/goals/${g}/`, { priority: '0.8', changefreq: 'weekly' }));
  urls.push(buildUrl('/goals/', { priority: '0.8', changefreq: 'weekly' }));
  for (const u of ['/best/', '/new/', '/publishers/', '/connect/', '/docs/autoskills/', '/docs/mcp/', '/docs/cli/', '/docs/security-scan/', '/packs/', '/submit/', '/for/', '/compare/']) urls.push(buildUrl(u, { priority: '0.7', changefreq: 'weekly' }));
  urls.push(buildUrl('/topics/', { priority: '0.8', changefreq: 'weekly' }));
  for (const t of hubJSON<{ topics: { id: string }[] }>('topics.json', { topics: [] }).topics) urls.push(buildUrl(`/topics/${t.id}/`, { priority: '0.8', changefreq: 'weekly' }));
  for (const pk of hubJSON<any[]>('packs.json', [])) urls.push(buildUrl(`/packs/${pk.id}/`, { priority: '0.7', changefreq: 'weekly' }));
  const best = hubJSON<any>('best.json', { cats: {}, tools: {} });
  for (const c of Object.keys(best.cats)) urls.push(buildUrl(`/best/${c}/`, { priority: '0.7', changefreq: 'weekly' }));
  for (const [t, v] of Object.entries<any>(best.tools)) { urls.push(buildUrl(`/for/${t}/`, { priority: '0.8', changefreq: 'weekly' })); urls.push(buildUrl(`/best/tool/${t}/`, { priority: '0.7', changefreq: 'weekly' })); for (const c of Object.keys(v.cats)) urls.push(buildUrl(`/best/tool/${t}/${c}/`, { priority: '0.6', changefreq: 'weekly' })); }
  for (const p of hubJSON<any[]>('publishers.json', []).filter((p) => p.items > 0)) urls.push(buildUrl(`/publishers/${p.slug}/`, { priority: '0.5', changefreq: 'weekly' }));
  for (const c of ['video-motion', 'design', 'ai', 'data', 'security', 'automation', 'business', 'productivity', 'education', 'development']) {
    urls.push(buildUrl(`/categories/${c}/`, { priority: '0.8', changefreq: 'daily' }));
  }

  // Item pages (/i/<id>/) are rendered by the Worker and listed in /sitemaps/items-N.xml, written by the daily sync.

  const companies = safeReadJson<{ companies?: Array<{ slug: string; lastAdded?: string | null }> }>('companies.json', {}).companies ?? [];
  if (companies.length > 0) urls.push(buildUrl('/companies/', { priority: '0.7', changefreq: 'weekly' }));
  for (const c of companies) {
    if (c.slug) urls.push(buildUrl(`/companies/${c.slug}/`, { priority: '0.7', changefreq: 'weekly', lastmod: c.lastAdded ?? undefined }));
  }

  for (const plugin of plugins) {
    if (plugin.slug) {
      urls.push(buildUrl(`/plugins/${plugin.slug}/`, { priority: '0.7', changefreq: 'weekly' }));
    }
  }

  const COMPONENT_TYPES = ['agents', 'commands', 'skills', 'mcps', 'hooks', 'settings', 'mods', 'loops', 'plugins'];
  // (old catalog component pages keep their URLs)
  for (const type of COMPONENT_TYPES) {
    const items = components[type];
    if (!Array.isArray(items)) continue;
    for (const c of items) {
      if (!c.path) continue;
      const slug = c.path.replace(/\.(md|json)$/, '');
      if (canonicalTwin(items, c)) continue; // a second copy of the same component, canonical to the first
      urls.push(buildUrl(`/component/${type}/${slug}/`, { priority: '0.6', changefreq: 'monthly', lastmod: lastCommitDate(type, slug) }));
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
};
