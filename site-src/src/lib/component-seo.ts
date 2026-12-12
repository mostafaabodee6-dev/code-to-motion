/**
 * Arabic titles and descriptions for the Claude Code Templates component pages (/component/…),
 * and which of two same-named components is the one search engines should keep.
 * Pure functions so they can be unit-tested with node --test.
 */

interface Named { name?: string; path?: string; description?: string | null }

// [noun, "ready" in the noun's gender]
const AR_TYPE: Record<string, [string, string]> = {
  skills: ['سكل', 'جاهز'],
  agents: ['وكيل', 'جاهز'],
  commands: ['أمر', 'جاهز'],
  settings: ['إعداد', 'جاهز'],
  hooks: ['Hook', 'جاهز'],
  mcps: ['خادم MCP', 'جاهز'],
  loops: ['حلقة', 'جاهزة'],
  mods: ['إضافة', 'جاهزة'],
  plugins: ['إضافة', 'جاهزة'],
};

export const arType = (typePlural: string): string => (AR_TYPE[typePlural] ?? ['أداة', 'جاهزة'])[0];

const slug = (c: Named) => String(c.path ?? c.name ?? '').replace(/\.(md|json)$/, '');
const category = (c: Named) => (slug(c).includes('/') ? slug(c).split('/')[0] : '');
const clean = (s: string) => s.replace(/\\n/g, ' ').replace(/<example>[\s\S]*?(<\/example>|$)/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Other components of the same type with the same name (case-insensitive), not counting this one. */
export function namesakes<T extends Named>(items: T[], c: Named): T[] {
  const n = (c.name ?? '').toLowerCase();
  return items.filter((s) => s !== c && slug(s) !== slug(c) && (s.name ?? '').toLowerCase() === n);
}

/**
 * When the same component sits in two category folders with the same description, every copy but the first
 * (by path) points rel=canonical at the first, so search engines keep one page.
 * Returns that first copy's slug, or '' when this page is the one to keep.
 */
export function canonicalTwin(items: Named[], c: Named): string {
  const d = clean(c.description ?? '');
  const twins = namesakes(items, c).filter((s) => clean(s.description ?? '') === d);
  if (twins.length === 0) return '';
  const first = [c, ...twins].map(slug).sort()[0];
  return first === slug(c) ? '' : first;
}

/** "<name> (<category>) — وكيل لـ Claude Code | Skilo"; the category only when another component shares the name. */
export function componentTitle(name: string, typePlural: string, items: Named[], c: Named): string {
  const cat = category(c) && namesakes(items, c).length > 0 ? ` (${category(c)})` : '';
  return `${name}${cat} — ${arType(typePlural)} لـ Claude Code | Skilo`;
}

/** Arabic lead-in, then the English description; at most 155 characters. */
export function componentDescription(name: string, typePlural: string, description?: string | null): string {
  const [noun, ready] = AR_TYPE[typePlural] ?? ['أداة', 'جاهزة'];
  const d = clean(description ?? '');
  const out = d ? `${noun} ${ready} لـ Claude Code: ${d}` : `${name}: ${noun} ${ready} لـ Claude Code تثبّته بأمر واحد.`;
  return out.length > 155 ? out.slice(0, 154).replace(/\s+\S*$/, '') + '…' : out;
}
