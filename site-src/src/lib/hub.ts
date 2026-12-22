// Skilo Hub client: reads the static data written by sync/skilo_sync.py (folder /hub/ at the site root).
// Everything here runs in the browser. Imported content is treated as untrusted text: markdown is
// rendered with marked and then filtered by an allow-list sanitizer (xss), and nothing is executed.
import { marked } from 'marked';
import { FilterXSS } from 'xss';
import { readLibrary, writeLibrary, type LibraryScope } from './library-storage';

export type Entry = {
  id: string; n: string; k: string; d: string; c: string | null; s: string; l: string; r: string;
  x: string[]; h: number; u: string | null; o: 0 | 1; f: 0 | 1; t?: string; p?: 0 | 1; a?: string;
  w?: 0 | 1; /* weak entry: hidden from default results */ sc?: 0 | 1; /* scan found nothing */ q?: number; /* quality 0-100 */
  fs?: number; /* first seen by Skilo, days since 1970-01-01 */ up?: number; /* last change seen by Skilo */
  v?: 0 | 1; /* reviewed by Skilo */ z?: 0 | 1; /* deprecated at the source */ g?: 0 | 1; /* written in Arabic */
};
export type Tool = { id: string; name: string; agent: string | null; skills_dir: string | null; docs: string; manual?: string };
export type Meta = {
  generated: number; total: number; by_type: Record<string, number>; by_category: Record<string, number>;
  categories: { id: string; en: string; ar: string; count: number }[]; tools: Tool[];
  compat_sources: { title: string; url: string }[]; review_queue: number; sources: number;
};
export type Item = {
  id: string; type: string; name: string; title: string; description: string; category: string | null; subcategories: string[];
  tags: string[]; source: { id: string; name: string; repo: string | null; path: string; url: string };
  license: { spdx: string; redistributable: boolean; file: string | null }; review: string; caution: string[];
  compat: Record<string, string>; install: any; content: string | null; truncated: boolean; also_in?: { source: string; name: string; url: string }[];
  upstream?: string; platform?: string; original?: boolean; local_page?: boolean; meta?: any; ar?: string; static?: boolean; shard?: number;
  deprecated?: boolean; reviewed?: boolean; access?: string; policy?: string; lang?: string; review_note?: string; format?: string; card?: boolean; rev?: string;
};

export const HUB = '/hub/';

const cache = new Map<string, Promise<any>>();
export function getJSON<T>(file: string): Promise<T> {
  if (!cache.has(file)) {
    const pending = fetch(HUB + file).then((r) => {
      if (!r.ok) throw new Error(r.status + ' ' + file); return r.json();
    }).catch(error => {
      if (cache.get(file) === pending) cache.delete(file); // do not evict a newer request
      throw error;
    });
    cache.set(file, pending);
    // Keep catalog indexes hot but bound item-shard retention on long sessions.
    const shards = [...cache.keys()].filter(k=>k.startsWith('items/'));
    if (shards.length>48) cache.delete(shards[0]);
  }
  const hit = cache.get(file)!;
  if (file.startsWith('items/')) { cache.delete(file); cache.set(file,hit); }
  return hit;
}
export const getMeta = () => getJSON<Meta>('meta.json');
export const TYPES = ['skill', 'prompt', 'agent', 'mcp', 'command', 'plugin', 'hook', 'setting', 'instruction', 'workflow', 'tool', 'mod', 'loop', 'template', 'example', 'tutorial', 'power'];
// Types that are installed into an AI tool (the rest are examples, lessons and libraries you open at the source).
export const INSTALLABLE = ['skill', 'agent', 'command', 'plugin', 'hook', 'setting', 'mod', 'loop', 'mcp', 'prompt', 'instruction', 'power', 'workflow'];
export const SHARDS = 1024;
/** days since 1970-01-01 -> 'YYYY-MM-DD' */
export const dayStr = (d?: number) => (d ? new Date(d * 86400000).toISOString().slice(0, 10) : '');
/** FNV-1a over the UTF-8 id, same as sync/skilo_sync.py and cloudflare/worker.js. */
export function shardOf(id: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h % SHARDS;
}
export type SearchFile = { t: string[]; c: string[]; s: string[]; l: string[]; r: string[]; x: string[]; rows: any[][] };
export function decode(f: SearchFile): Entry[] {
  return f.rows.map((r) => {
    const x: string[] = [];
    f.x.forEach((tool, i) => { if (r[9] & (1 << i)) x.push(tool); });
    return { id: r[0], n: r[1], k: r[2] || r[1], d: r[3], t: f.t[r[4]], c: r[5] >= 0 ? f.c[r[5]] : null, s: f.s[r[6]], l: f.l[r[7]],
      r: f.r[r[8]], x, h: r[10], o: (r[11] & 1) as 0 | 1, f: ((r[11] >> 1) & 1) as 0 | 1, p: ((r[11] >> 2) & 1) as 0 | 1,
      v: ((r[11] >> 3) & 1) as 0 | 1, z: ((r[11] >> 4) & 1) as 0 | 1, g: ((r[11] >> 5) & 1) as 0 | 1, u: r[12] || null, a: r[13] || undefined, fs: r[14] || 0, up: r[15] || 0,
      w: ((r[11] >> 6) & 1) as 0 | 1, sc: ((r[11] >> 7) & 1) as 0 | 1, q: r[16] || 0 };
  });
}
export async function getIndex(types: string[] = TYPES): Promise<Entry[]> {
  const meta = await getMeta();
  const lists = await Promise.all(types.filter((t) => meta.by_type[t]).map((t) => getJSON<SearchFile>(`search-${t}.json`).then(decode)));
  return lists.flat();
}
/** Default browse order: best first, with a small step down for each earlier item from the same source,
 *  so one publisher does not fill the page. Used by Explore and by its build-time first page. */
export function defaultOrder(hits: Entry[]): Entry[] {
  const seen: Record<string, number> = {};
  // file-name or numbered titles (".editorconfig", "/cmd", "1. RULES") go lower; an Arabic description moves an item up, since most readers browse in Arabic
  const mix = (id: string) => { let h = 0x811c9dc5; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const odd = (n: string) => (/^[^A-Za-z\u0600-\u06FF]/.test(n || '') ? 15 : 0);
  return hits.map((e, i) => { const k = (seen[e.s] = (seen[e.s] ?? -1) + 1); return { e, sc: (e.q || 0) - 6 * Math.min(k, 6) - odd(e.n) + (e.a ? 12 : 0), i }; })
    .sort((a, b) => b.sc - a.sc || mix(a.e.id) - mix(b.e.id) || a.i - b.i).map((x) => x.e);   // ties: a stable shuffle, not A→Z
}
export const rankKey = (e: Entry) => `${e.o ? 0 : 1}${e.r === 'official' ? 0 : 1}${e.f ? 0 : 1}${(e.n || '').toLowerCase()}`;
/** Loads the per-type search files in parallel and reports each one as it arrives, so the first cards show
 *  before the biggest files finish. The merged list keeps the same order as the build (Originals, official, with content). */
export async function getIndexProgressive(types: string[] = TYPES, onPart: (all: Entry[], done: boolean) => void, first?: string): Promise<void> {
  const meta = await getMeta();
  const want = types.filter((t) => meta.by_type[t]).sort((a, b) => (a === first ? -1 : b === first ? 1 : meta.by_type[a] - meta.by_type[b]));
  let acc: Entry[] = []; let left = want.length;
  if (!left) { onPart([], true); return; }
  await Promise.all(want.map((t) => getJSON<SearchFile>(`search-${t}.json`).then(decode).then((list) => {
    acc = acc.concat(list); left -= 1;
    const keyed = acc.map((e) => [rankKey(e), e] as const).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    onPart(keyed.map((x) => x[1]), left === 0);
  })));
}
export async function getItem(id: string): Promise<Item | null> {
  const s = await getJSON<Record<string, Item>>(`items/${String(shardOf(id)).padStart(4, '0')}.json`);
  return s[id] || null;
}

// ---------- labels ----------
export const isAr = () => { try { return localStorage.getItem('ctm-lang') !== 'en'; } catch { return true; } };
export const TYPE_LABEL: Record<string, [string, string]> = {
  skill: ['Skills', 'السكلز'], prompt: ['Prompts', 'البرومبتات'], agent: ['Agents', 'الإيجنتس'], mcp: ['MCP servers', 'خوادم MCP'],
  command: ['Commands', 'الأوامر'], plugin: ['Plugins', 'البلقنز'], hook: ['Hooks', 'الهوكس'], setting: ['Settings', 'الإعدادات'],
  instruction: ['Instructions', 'التعليمات'], workflow: ['Workflows', 'سير العمل'], tool: ['Tools', 'الأدوات'], mod: ['Mods', 'المودز'],
  loop: ['Loops', 'اللوبات'], template: ['Templates', 'القوالب'], example: ['Examples', 'الأمثلة'], tutorial: ['Tutorials', 'الدروس'], power: ['Powers', 'الباورز'],
};
export const REVIEW_LABEL: Record<string, [string, string]> = {
  official: ['Official source', 'مصدر رسمي'], community: ['Community source', 'مصدر مجتمعي'],
  'skilo-original': ['Skilo Original', 'من Skilo'], 'requires-caution': ['Requires caution', 'يحتاج حذر'],
};
export const STATUS_LABEL: Record<string, [string, string]> = {
  native: ['Native support', 'دعم أصلي'], compatible: ['Compatible', 'متوافق'], adapt: ['Requires adaptation', 'يحتاج تعديل'],
  experimental: ['Experimental', 'تجريبي'], unsupported: ['Unsupported', 'غير مدعوم'], unknown: ['Unknown', 'غير معروف'],
};
export const L = (pair: [string, string] | undefined, ar = isAr()) => (pair ? (ar ? pair[1] : pair[0]) : '');

// ---------- search ----------
// Normalizes Arabic (alef forms, ta marbuta, ya, diacritics) and Latin (case, accents) so both match loosely.
export function norm(s: string): string {
  return (s || '').toLowerCase().normalize('NFKD').replace(/[̀-ًͯ-ٰٟ]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ـ/g, '')
    .replace(/[_\-./]+/g, ' ');
}
// Arabic words people type → English terms used in the catalog.
const AR_SYN: Record<string, string> = {
  'فيديو': 'video', 'موشن': 'motion', 'انيميشن': 'animation', 'تصميم': 'design', 'واجهه': 'ui', 'واجهات': 'ui', 'برمجه': 'code',
  'كود': 'code', 'بيانات': 'data', 'تحليل': 'analysis', 'امان': 'security', 'حمايه': 'security', 'اختبار': 'test', 'نشر': 'deploy',
  'تسويق': 'marketing', 'مبيعات': 'sales', 'مستند': 'document', 'مستندات': 'document', 'عرض': 'presentation', 'شرائح': 'slides',
  'جدول': 'spreadsheet', 'اكسل': 'excel', 'بحث': 'research', 'تعليم': 'learn', 'كتابه': 'writing', 'ترجمه': 'translate',
  'ملخص': 'summary', 'تلخيص': 'summarize', 'صوره': 'image', 'صور': 'image', 'صوت': 'audio', 'اتمته': 'automation',
  'قاعده بيانات': 'database', 'موقع': 'website', 'تطبيق': 'app', 'جوال': 'mobile', 'سيو': 'seo', 'برومبت': 'prompt',
  'وكيل': 'agent', 'ايجنت': 'agent', 'سكل': 'skill', 'مهاره': 'skill', 'اوامر': 'command', 'خادم': 'server', 'بريد': 'email',
  'ايميل': 'email', 'رسائل': 'message', 'محادثه': 'chat', 'شات': 'chat', 'بوت': 'bot', 'روبوت': 'robot', 'ذكاء اصطناعي': 'ai',
  'تعلم الاله': 'machine learning', 'نموذج': 'model', 'نماذج': 'model', 'تدريب': 'training', 'خط': 'font', 'خطوط': 'font',
  'الوان': 'color', 'لون': 'color', 'شعار': 'logo', 'هويه': 'brand', 'ايقونه': 'icon', 'ايقونات': 'icon', 'رسم': 'drawing',
  'رسوم بيانيه': 'chart', 'رسم بياني': 'chart', 'لوحه': 'dashboard', 'تقرير': 'report', 'تقارير': 'report', 'فاتوره': 'invoice',
  'محاسبه': 'accounting', 'ماليه': 'finance', 'عقد': 'contract', 'قانوني': 'legal', 'سيره ذاتيه': 'resume', 'وظيفه': 'job',
  'مقابله': 'interview', 'سوشال': 'social media', 'تواصل اجتماعي': 'social media', 'انستقرام': 'instagram', 'تويتر': 'twitter',
  'يوتيوب': 'youtube', 'بودكاست': 'podcast', 'موسيقى': 'music', 'تعليق صوتي': 'voice', 'ترجمه نصيه': 'subtitle', 'مونتاج': 'editing',
  'تحرير': 'edit', 'كتاب': 'book', 'مقال': 'article', 'مدونه': 'blog', 'محتوى': 'content', 'ملاحظات': 'notes', 'مهام': 'task',
  'اجتماع': 'meeting', 'تقويم': 'calendar', 'متجر': 'store', 'تجاره الكترونيه': 'ecommerce', 'دفع': 'payment', 'منتج': 'product',
  'عملاء': 'customer', 'اختبارات': 'test', 'اخطاء': 'bug', 'تصحيح': 'debug', 'مراجعه': 'review', 'اداء': 'performance',
  'سحابه': 'cloud', 'حاويه': 'docker', 'خوادم': 'server', 'شبكه': 'network', 'لعبه': 'game', 'العاب': 'game', 'ويب': 'web',
  'واجهه خلفيه': 'backend', 'واجهه اماميه': 'frontend', 'جافاسكربت': 'javascript', 'بايثون': 'python', 'رياضيات': 'math',
  'طب': 'medical', 'صحه': 'health', 'علوم': 'science', 'ورقه بحثيه': 'paper', 'طلاب': 'student', 'معلم': 'teacher', 'عربي': 'arabic',
  'روايه': 'novel fiction', 'روايات': 'novel fiction', 'قصه': 'story', 'قصص': 'story', 'شعر': 'poetry poem',
  'استخراج نص': 'ocr', 'قراءه الصور': 'ocr', 'بي دي اف': 'pdf', 'وورد': 'word docx', 'باوربوينت': 'powerpoint pptx', 'بوربوينت': 'powerpoint pptx',
  // brand and tool names typed in Arabic letters
  'كانفا': 'canva', 'كانفى': 'canva', 'فيجما': 'figma', 'فيغما': 'figma', 'نوشن': 'notion', 'نوشين': 'notion', 'جيت هب': 'github', 'قيت هب': 'github',
  'جيتهب': 'github', 'سوبابيس': 'supabase', 'سوبا بيس': 'supabase', 'فايربيس': 'firebase', 'فيرسل': 'vercel', 'ستريب': 'stripe', 'شوبيفاي': 'shopify',
  'ووردبريس': 'wordpress', 'ورد بريس': 'wordpress', 'تيليجرام': 'telegram', 'تلجرام': 'telegram', 'تليجرام': 'telegram', 'واتساب': 'whatsapp', 'واتس اب': 'whatsapp',
  'ديسكورد': 'discord', 'سلاك': 'slack', 'جيميناي': 'gemini', 'جيمناي': 'gemini', 'جمناي': 'gemini', 'شات جي بي تي': 'chatgpt', 'شات جبت': 'chatgpt',
  'كلود': 'claude', 'كيرسر': 'cursor', 'كورسر': 'cursor', 'تيك توك': 'tiktok', 'تيكتوك': 'tiktok', 'لينكدان': 'linkedin', 'لينكد ان': 'linkedin',
  'جيرا': 'jira', 'اوبسيديان': 'obsidian', 'زابير': 'zapier', 'ميدجورني': 'midjourney', 'بيربليكستي': 'perplexity', 'بربلكستي': 'perplexity',
  'رياكت': 'react', 'ريأكت': 'react', 'نكست': 'next', 'فلاتر': 'flutter', 'لارافيل': 'laravel', 'جانغو': 'django', 'دوكر': 'docker', 'جوجل': 'google',
  'قوقل': 'google', 'درايف': 'drive', 'شيتس': 'sheets', 'ان ايت ان': 'n8n', 'سيلزفورس': 'salesforce', 'هب سبوت': 'hubspot',
};
// English words people type → other words the catalog uses for the same thing (each typed word may match any of them)
const EN_SYN: Record<string, string[]> = {
  slides: ['presentation', 'pptx', 'deck', 'powerpoint'], presentation: ['slides', 'pptx', 'deck'], deck: ['slides', 'presentation'],
  powerpoint: ['pptx', 'slides'], word: ['docx', 'document'], doc: ['docx', 'document'], docs: ['documentation', 'docx'],
  excel: ['xlsx', 'spreadsheet'], spreadsheet: ['xlsx', 'excel', 'csv', 'sheets'], sheet: ['spreadsheet', 'xlsx'],
  video: ['remotion', 'ffmpeg', 'motion'], animation: ['motion', 'animate', 'lottie'], motion: ['animation', 'remotion'],
  db: ['database', 'sql'], database: ['sql', 'postgres', 'db'], postgres: ['postgresql'], postgresql: ['postgres'],
  k8s: ['kubernetes'], kubernetes: ['k8s'], js: ['javascript'], ts: ['typescript'], py: ['python'],
  test: ['testing', 'tests', 'e2e', 'qa'], testing: ['test', 'e2e'], ui: ['interface', 'design', 'frontend'], ux: ['design', 'usability'],
  email: ['mail', 'gmail'], mail: ['email'], chart: ['visualization', 'graph', 'plot'], graph: ['chart', 'visualization'],
  scrape: ['scraping', 'crawl', 'crawler'], scraping: ['scrape', 'crawl'], crawl: ['scrape', 'crawler'],
  deploy: ['deployment', 'hosting'], llm: ['model', 'gpt', 'claude'], rag: ['retrieval', 'embedding'], seo: ['search engine'],
  image: ['images', 'photo', 'picture'], photo: ['image'], audio: ['sound', 'voice', 'speech'], speech: ['voice', 'tts', 'audio'],
  translate: ['translation', 'i18n'], translation: ['translate', 'i18n'], security: ['secure', 'vulnerability', 'audit'],
};
export function expandQuery(q: string): string[] {
  const n = norm(q).trim();
  if (!n) return [];
  const words = n.split(/\s+/);
  const out = new Set(words);
  for (const [ar, en] of Object.entries(AR_SYN)) if (n.includes(norm(ar))) en.split(' ').forEach((w) => out.add(w));
  return [...out].filter((w) => w.length > 1 || /[؀-ۿ]/.test(w));
}
// Typo check for words of 4+ letters: 1 edit (2 for words of 8+ letters); swapping two neighbouring letters counts as 1.
export function near(a: string, b: string): boolean {
  const max = Math.min(a.length, b.length) >= 8 ? 2 : 1;
  if (Math.abs(a.length - b.length) > max || a === b) return a === b;
  if (a[0] !== b[0] && a[1] !== b[1]) return false;   // cheap filter: typos rarely touch both first letters
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v); if (v < low) low = v;
    }
    if (low > max) return false;
    prev2 = prev; prev = cur;
  }
  return prev[b.length] <= max;
}
const hayCache = new WeakMap<Entry, { name: string; all: string; words: string[] }>();
function hay(e: Entry) {
  let h = hayCache.get(e);
  if (!h) {
    const name = norm(e.n + ' ' + e.k);
    const all = name + ' ' + norm(e.d) + ' ' + norm(e.a || '') + ' ' + (e.c || '');
    h = { name, all, words: all.split(/\s+/) };
    hayCache.set(e, h);
  }
  return h;
}
export function score(e: Entry, terms: string[]): number {
  if (!terms.length) return 1;
  const h = hay(e); let s = 0;
  for (const t of terms) {
    if (h.name.includes(t)) s += h.name.startsWith(t) ? 12 : 8;
    else if (h.all.includes(t)) s += 3;
    else if (t.length >= 4 && h.words.some((w) => near(w, t))) s += 2;
    else return 0;
  }
  if (e.o) s += 4;
  if (e.r === 'official') s += 2;
  return s;
}
/** Search with fallbacks: exact words first; then "power pount" → "powerpount"; then any-word matches ranked by how many words hit. */
export function search(all: Entry[], q: string, limit = 60): Entry[] {
  const first = searchStrict(all, q, limit);
  if (first.length) return first;
  const words = norm(q).trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return first;
  for (let i = 0; i < words.length - 1; i++) {   // two typed words that are really one (power point, java script)
    const joined = [...words.slice(0, i), words[i] + words[i + 1], ...words.slice(i + 2)].join(' ');
    const r = searchStrict(all, joined, limit);
    if (r.length) return r;
  }
  const tally = new Map<Entry, number>();
  for (const w of words) for (const e of searchStrict(all, w, 400)) tally.set(e, (tally.get(e) || 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map((x) => x[0]);
}
function searchStrict(all: Entry[], q: string, limit = 60): Entry[] {
  const terms = expandQuery(q);
  if (!terms.length) return all.slice(0, limit);
  // every typed word must match; Arabic synonyms are optional extras
  const typed = norm(q).trim().split(/\s+/);
  const scored: [number, Entry][] = [];
  const latin = typed.filter((w) => !/[\u0600-\u06FF]/.test(w));
  const arabic = typed.filter((w) => /[\u0600-\u06FF]/.test(w));
  const extra = terms.filter((t) => !typed.includes(t));
  for (const e of all) {
    // every Latin word must match; each Arabic word matches itself or its English synonym
    let s = 0, miss = false;
    for (const w of latin) {   // a typed word matches itself, or (a little lower) one of its synonyms
      const own = score(e, [w]);
      const alt = own ? 0 : Math.max(0, ...(EN_SYN[w] || []).map((x) => score(e, [x]) - 1));
      if (!own && alt <= 0) { miss = true; break; }
      s += own || alt;
    }
    if (miss) continue;
    if (latin.length > 1) s -= (latin.length - 1) * ((e.o ? 4 : 0) + (e.r === 'official' ? 2 : 0));   // count the source bonus once
    if (arabic.length) {
      const ar = Math.max(score(e, arabic), extra.length ? Math.max(...extra.map((t) => score(e, [t]))) : 0);
      if (ar === 0) continue;
      s += ar;
    }
    if (s > 0) scored.push([s, e]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  return scored.slice(0, limit).map((x) => x[1]);
}

// ---------- markdown (sanitized) ----------
const filter = new FilterXSS({
  whiteList: {
    h1: [], h2: [], h3: [], h4: [], h5: [], h6: [], p: [], br: [], hr: [], strong: [], em: [], del: [], code: ['class'], pre: [],
    blockquote: [], ul: [], ol: ['start'], li: [], table: [], thead: [], tbody: [], tr: [], th: ['align'], td: ['align'],
    a: ['href', 'title'], img: ['alt', 'title', 'src', 'width', 'height'], details: [], summary: [], kbd: [], sup: [], sub: [], input: ['type', 'checked', 'disabled'],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
  onTagAttr(tag, name, value) {
    if (tag === 'a' && name === 'href') {
      const v = value.trim();
      if (/^(https?:|mailto:|#)/i.test(v)) return `href="${v.replace(/"/g, '&quot;')}" rel="nofollow noopener noreferrer" target="_blank"`;
      return ''; // drops javascript:, data:, relative links into someone else's repo
    }
    if (tag === 'input' && name === 'type') return value === 'checkbox' ? 'type="checkbox"' : '';
    if (tag === 'img' && name === 'src') {   // images: https only (relative paths were made absolute before this)
      const v = value.trim();
      return /^https:\/\//i.test(v) ? `src="${v.replace(/"/g, '&quot;')}" loading="lazy" decoding="async" referrerpolicy="no-referrer"` : '';
    }
    if (tag === 'img' && (name === 'width' || name === 'height')) return /^\d{1,4}$/.test(value) ? `${name}="${value}"` : '';
    if ((tag === 'blockquote' || tag === 'p' || tag === 'li') && name === 'class' && /^md-alert[a-z -]*$/.test(value)) return `class="${value}"`;
    if ((tag === 'p' || tag === 'li') && name === 'dir' && value === 'auto') return 'dir="auto"';
    return undefined;
  },
});
const ALERT: Record<string, [string, string]> = { note: ['Note', 'ملاحظة'], tip: ['Tip', 'نصيحة'], important: ['Important', 'مهم'], warning: ['Warning', 'تحذير'], caution: ['Caution', 'انتبه'] };
/** Markdown → safe HTML. `fileUrl` (the file's GitHub page) turns relative images and links into full GitHub links. */
export function renderMarkdown(md: string, fileUrl?: string | null): string {
  const body = md.replace(/^\uFEFF?---\s*\n[\s\S]*?\n---\s*\n?/, '');
  // the page already has its h1: shift the content's headings down one level
  let html = (marked.parse(body, { async: false, gfm: true }) as string).replace(/<(\/?)h([1-5])(?=[\s>])/g, (_m, c, n) => `<${c}h${Number(n) + 1}`);
  // the file's page (…/blob/<branch>/<path>), a folder (…/tree/<branch>/<path>) or the repository itself (README → HEAD)
  const gh = fileUrl?.match(/^https:\/\/github\.com\/([^/]+\/[^/#?]+)\/blob\/([^/]+)\/(.*\/)?[^/]*$/)
    || fileUrl?.match(/^https:\/\/github\.com\/([^/]+\/[^/#?]+)\/tree\/([^/]+)\/?(.*?\/?)$/)?.map((x, i) => (i === 3 && x && !x.endsWith('/') ? x + '/' : x)) as RegExpMatchArray | undefined
    || (fileUrl?.match(/^https:\/\/github\.com\/([^/]+\/[^/#?]+)\/?$/) ? ([fileUrl, fileUrl!.replace(/^https:\/\/github\.com\/|\/$/g, ''), 'HEAD', ''] as unknown as RegExpMatchArray) : undefined);
  if (gh) {
    const raw = `https://raw.githubusercontent.com/${gh[1]}/${gh[2]}/`, page = `https://github.com/${gh[1]}/blob/${gh[2]}/`, dir = gh[3] || '';
    const resolve = (rel: string) => {
      const parts = (rel.startsWith('/') ? rel.slice(1) : dir + rel).split('/'); const out: string[] = [];
      for (const x of parts) { if (x === '..') out.pop(); else if (x !== '.' && x !== '') out.push(x); }
      return out.join('/');
    };
    html = html.replace(/(<img\b[^>]*\ssrc=")(?!https?:|data:|\/\/)([^"#?]+)/gi, (_m, a, rel) => a + raw + resolve(rel))
      .replace(/(<a\b[^>]*\shref=")(?!https?:|mailto:|#|\/\/)([^"]+)/gi, (_m, a, rel) => a + page + resolve(rel));
  }
  // GitHub alerts: > [!NOTE] … become labelled boxes
  html = html.replace(/<blockquote>\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>)?\s*/gi, (_m, k) => {
    const t = ALERT[k.toLowerCase()];
    return `<blockquote class="md-alert md-alert-${k.toLowerCase()}"><p class="md-alert-title">${t[0]} · ${t[1]}</p><p>`;
  });
  // mixed Arabic/English lines: each paragraph and list item finds its own direction
  html = html.replace(/<(p|li)>/g, '<$1 dir="auto">');
  // an image left without a safe address is dropped instead of showing a broken picture
  return filter.process(html).replace(/<img(?![^>]*\ssrc=)[^>]*>/gi, '');
}
export function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^﻿?---\s*\n([\s\S]*?)\n---/);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (mm) out[mm[1]] = mm[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

// ---------- install ----------
export type Install = { title: [string, string]; code?: string; steps?: [string, string][]; link?: string };
export function installFor(item: Item, tool: Tool): Install[] {
  const st = item.compat[tool.id] || 'unknown';
  const out: Install[] = [];
  const inst = item.install || {};
  const slug = (item.name || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (st === 'unsupported') return out;
  if (item.type === 'skill') {
    if (inst.npx_skills && tool.agent) {
      out.push({ title: ['Install with the skills CLI (Node 22+)', 'ثبّت بأداة skills (Node 22 أو أحدث)'],
        code: `npx skills add ${inst.npx_skills.repo} --skill ${inst.npx_skills.skill} -a ${tool.agent}` });
    }
    if (tool.skills_dir) {
      out.push({ title: ['Or add it by hand', 'أو أضفه يدويًا'], code: `${tool.skills_dir}/${slug}/SKILL.md`,
        steps: [[`Create the folder ${tool.skills_dir}/${slug}/ in your project`, `أنشئ المجلد ${tool.skills_dir}/${slug}/ داخل مشروعك`],
                ['Save the content below as SKILL.md inside it', 'احفظ المحتوى تحت باسم SKILL.md داخله'],
                ['Restart the tool or start a new session', 'أعد تشغيل الأداة أو افتح جلسة جديدة']] });
    } else if (tool.manual) {
      out.push({ title: ['Add it in the app', 'أضفه من التطبيق'], steps: [[tool.manual, tool.manual]] });
    }
    if (inst.cct && tool.id === 'claude-code') out.push({ title: ['With Claude Code Templates', 'عبر Claude Code Templates'], code: `npx claude-code-templates@latest --skill=${inst.cct.path} --yes` });
  } else if (item.type === 'mcp' && inst.mcp && inst.mcp.url) {
    const n = String(inst.mcp.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    if (tool.id === 'claude-code') out.push({ title: ['Add the hosted server to Claude Code', 'أضف الخادم المستضاف إلى Claude Code'], code: `claude mcp add --transport http ${n} ${inst.mcp.url}` });
    if (tool.id === 'codex') out.push({ title: ['Add to ~/.codex/config.toml', 'أضفه إلى ‎~/.codex/config.toml'], code: `[mcp_servers.${n}]\nurl = "${inst.mcp.url}"` });
    out.push({ title: ['Server URL (remote MCP)', 'رابط الخادم (MCP عن بعد)'], code: inst.mcp.url });
    if (inst.mcp.from && inst.mcp.from !== 'server.json') out.push({ title: ['Taken from the project README. Check it there before you connect.', 'مأخوذ من ملف README للمشروع. تأكد منه هناك قبل الربط.'] });
  } else if (item.type === 'mcp' && inst.mcp && inst.mcp.args?.length) {
    const cfg = JSON.stringify({ mcpServers: { [inst.mcp.name]: { command: inst.mcp.command, args: inst.mcp.args } } }, null, 2);
    if (tool.id === 'claude-code') out.push({ title: ['Add to Claude Code', 'أضفه إلى Claude Code'], code: `claude mcp add ${inst.mcp.name} -- ${inst.mcp.command} ${inst.mcp.args.join(' ')}` });
    if (tool.id === 'codex') out.push({ title: ['Add with the Codex CLI', 'أضفه عبر Codex CLI'], code: `codex mcp add ${inst.mcp.name} -- ${inst.mcp.command} ${inst.mcp.args.join(' ')}` });
    if (tool.id === 'gemini-cli' || tool.id === 'qwen-code') out.push({ title: [`Add with the ${tool.name} CLI`, `أضفه عبر ${tool.name}`], code: `${tool.id === 'gemini-cli' ? 'gemini' : 'qwen'} mcp add ${inst.mcp.name} ${inst.mcp.command} ${inst.mcp.args.join(' ')}` });
    out.push({ title: ['MCP config (JSON)', 'إعداد MCP بصيغة JSON'], code: cfg });
    if (inst.mcp.from && inst.mcp.from !== 'server.json') out.push({ title: ['Taken from the project README. Check it there before you run it.', 'مأخوذ من ملف README للمشروع. تأكد منه هناك قبل التشغيل.'] });
  } else if (item.type === 'mcp' && inst.cct && tool.id === 'claude-code') {
    out.push({ title: ['With Claude Code Templates', 'عبر Claude Code Templates'], code: `npx claude-code-templates@latest --mcp=${inst.cct.path} --yes` });
  } else if (['agent', 'command', 'hook', 'setting', 'mod', 'loop'].includes(item.type) && tool.id === 'claude-code') {
    if (inst.cct) out.push({ title: ['With Claude Code Templates', 'عبر Claude Code Templates'], code: `npx claude-code-templates@latest --${inst.cct.flag}=${inst.cct.path} --yes` });
    const dir = item.type === 'agent' ? '.claude/agents' : item.type === 'command' ? '.claude/commands' : null;
    if (dir) out.push({ title: ['Or add it by hand', 'أو أضفه يدويًا'], code: inst.file_path || `${dir}/${inst.file || slug + '.md'}` });
  } else if (item.type === 'plugin' && inst.claude_plugin && tool.id === 'claude-code') {
    out.push({ title: ['In Claude Code', 'داخل Claude Code'], code: `/plugin marketplace add ${inst.claude_plugin.marketplace}\n/plugin install ${inst.claude_plugin.name}` });
  } else if (['instruction', 'prompt'].includes(item.type) && item.source.id === '05' && tool.id === 'copilot') {
    out.push({ title: ['Add to your repository', 'أضفه إلى مستودعك'], code: `.github/${item.type === 'prompt' ? 'prompts' : 'instructions'}/${inst.copilot_file}` });
  } else if (item.type === 'prompt') {
    out.push({ title: ['Copy and paste it into the chat', 'انسخه والصقه في المحادثة'] });
  } else if (item.platform && tool.name === item.platform) {
    out.push({ title: [`Import into ${item.platform}`, `استورده في ${item.platform}`], link: item.source.url });
  }
  if (st === 'adapt') out.push({ title: ['Needs adaptation: this format was made for another tool. Move the instructions into this tool\'s rules or prompt file.', 'يحتاج تعديل: هذا الشكل مصمم لأداة أخرى. انقل التعليمات إلى ملف القواعد أو البرومبت في هذه الأداة.'] });
  return out;
}

// ---------- My Library (this browser only) ----------
export type Lib = { fav: Record<string, { n: string; t: string; h: number; at: number; v?: string }>; del?: Record<string, number>; hist: { id: string; n: string; t: string; h: number; at: number }[]; histClearedAt?: number; prompts: { id: string; title: string; text: string; at: number }[]; promptDel?: Record<string, number>; tool?: string; toolChosen?: boolean };
export function lib(): Lib {
  const empty = (): Lib => ({ fav: {}, hist: [], prompts: [] });
  const v = readLibrary(empty);
  return v && v.fav && Array.isArray(v.hist) && Array.isArray(v.prompts) ? v : empty();
}
export function saveLib(l: Lib, scope?: LibraryScope): boolean { return writeLibrary(l, scope); }
export function removePrompt(l: Lib, id: string) {
  l.prompts = l.prompts.filter(p => p.id !== id);
  l.promptDel = { ...l.promptDel, [id]: Date.now() };
}
export function clearHistory(l: Lib) {
  l.hist = [];
  l.histClearedAt = Date.now();
}
export function toggleFav(e: { id: string; n: string; t: string; h: number; v?: string }): boolean {
  const l = lib();
  if (l.fav[e.id]) removeFav(l, e.id);
  else { l.fav[e.id] = { n: e.n, t: e.t, h: e.h, at: Date.now(), ...(e.v ? { v: e.v } : {}) }; if (l.del) delete l.del[e.id]; }
  return saveLib(l) ? !!l.fav[e.id] : !!lib().fav[e.id];
}
// A removal leaves a dated marker so syncing with the account does not bring the item back.
export function removeFav(l: Lib, id: string) { delete l.fav[id]; l.del = { ...(l.del || {}), [id]: Date.now() }; }
export function pushHistory(e: { id: string; n: string; t: string; h: number }) {
  const l = lib();
  l.hist = [{ ...e, at: Date.now() }, ...l.hist.filter((x) => x.id !== e.id)].slice(0, 60);
  saveLib(l);
}
export function preferredTool(): string { return lib().tool || 'claude-code'; }
export function setPreferredTool(id: string) { const l = lib(); l.tool = id; saveLib(l); }

// Every item has its own page at /i/<id>/ (rendered by the Worker); items copied from the old catalog keep their local page.
export const entryUrl = (e: { id: string; h?: number; u?: string | null; p?: number }) => (e.u && e.u.startsWith('/') ? e.u : itemUrl(e.id));
export const itemUrl = (id: string, _h?: number) => `/i/${encodeURIComponent(id)}/`;
export async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
