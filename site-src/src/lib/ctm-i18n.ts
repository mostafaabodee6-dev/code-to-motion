// Arabic / English for the whole site, without touching each component:
// the page is rendered in English, and in Arabic mode this walks the text
// nodes (and placeholder/title/aria-label) and swaps known UI strings, then
// keeps doing it for anything React renders later (MutationObserver).
// Component names, descriptions, file contents and code stay as they are.

import AR_DESC from '../data/ar-descriptions.json';

// FNV-1a of a component description -> short Arabic description (top components).
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
}

const AR: Record<string, string> = {
  // Navigation
  'Workplace': 'مساحتي', 'My Components': 'مكوناتي', 'My components': 'مكوناتي',
  'Browse': 'تصفح', 'Resources': 'مصادر', 'Skills': 'السكلز', 'Agents': 'الإيجنتس', 'Commands': 'الأوامر',
  'Settings': 'الإعدادات', 'Hooks': 'الهوكس', 'MCPs': 'MCPs', 'Mods': 'المودز', 'Plugins': 'البلقنز', 'Loops': 'اللوبس',
  'Templates': 'القوالب', 'Companies': 'الشركات', 'Trending': 'الرائج', 'Leaderboard': 'الترتيب', 'Jobs': 'الوظائف',
  'Certifications': 'الشهادات', 'Docs': 'التوثيق', 'About': 'عن الموقع', 'New': 'جديد', 'NEW': 'جديد',
  'Sign In': 'تسجيل الدخول', 'Sign in': 'تسجيل الدخول', 'Sign out': 'تسجيل الخروج', 'Sign Out': 'تسجيل الخروج',
  'Search components...': 'ابحث في المكونات...', 'Search components…': 'ابحث في المكونات…', 'Search': 'بحث',
  'Toggle sidebar': 'إظهار القائمة', 'Collapse sidebar': 'تصغير القائمة', 'Close menu': 'إغلاق القائمة',
  'Toggle menu': 'القائمة', 'Close sidebar': 'إغلاق القائمة', 'Stars on GitHub': 'النجوم على GitHub',
  // Home
  'The best components for Claude Code, ready to install': 'أفضل المكونات لـ Claude Code، جاهزة للتثبيت',
  'Skills, agents, MCP servers, hooks, settings, mods, loops and plugins. Every component is a plain file you can read before you install it.':
    'سكلز وإيجنتس وسيرفرات MCP وهوكس وإعدادات ومودز ولوبس وبلقنز. كل مكون ملف عادي تقدر تقرأه قبل ما تثبته.',
  'Visitors': 'الزوار', 'Likes': 'الإعجابات', 'Like': 'إعجاب', 'Downloads': 'التحميلات', 'DOWNLOADS': 'التحميلات',
  'What each company publishes, and what the community built for it': 'وش تنشر كل شركة، ووش بناه المجتمع لها',
  'All companies →': 'كل الشركات ←', 'Most installed this week': 'الأكثر تثبيتًا هالأسبوع',
  'Unique installers in the last 7 days, bulk installers left out': 'عدد المثبتين في آخر 7 أيام',
  'Leaderboard →': 'الترتيب ←', 'Trending →': 'الرائج ←', 'Rising': 'صاعد', 'RISING': 'صاعد',
  'New and already in use': 'جديد ومستخدم', 'Collections': 'مجموعات', 'Picked by the maintainers': 'مختارة',
  'What is Skilo?': 'وش هو Skilo؟', 'Component type': 'نوع المكون',
  'Rising this week': 'صاعد هالأسبوع', 'new this week': 'جديد هالأسبوع',
  // Lists
  'All categories': 'كل التصنيفات', 'Filters': 'فلاتر', 'Sort by': 'ترتيب حسب', 'Most Popular': 'الأكثر شعبية',
  'Alphabetical': 'أبجديًا', '+ Add Page to Stack': '+ أضف الصفحة للستاك', 'to search': 'للبحث',
  'Loading components': 'جاري تحميل المكونات', 'Preparing your experience...': 'نجهز لك الصفحة...',
  'Specialized AI agents for every development task': 'إيجنتس متخصصة لكل مهمة برمجية',
  'Configuration templates for optimal Claude Code setup': 'قوالب إعدادات لأفضل تجهيز لـ Claude Code',
  'Connect to databases, APIs, and external services': 'اربط قواعد البيانات والـ APIs والخدمات الخارجية',
  'Pre-built templates and configurations to supercharge your AI workflow': 'قوالب وإعدادات جاهزة تقوي شغلك مع الذكاء الاصطناعي',
  'Plugins & Marketplaces': 'البلقنز والمتاجر', 'Trending Components': 'المكونات الرائجة',
  'Harness Components Leaderboard': 'ترتيب المكونات', 'Components ranked': 'مكونات مرتبة',
  'Installs counted': 'تثبيتات محسوبة', 'Updated': 'آخر تحديث', 'Overview': 'نظرة عامة',
  'Full Skills ranking →': 'ترتيب السكلز كامل ←', 'Full Agents ranking →': 'ترتيب الإيجنتس كامل ←',
  'Full Commands ranking →': 'ترتيب الأوامر كامل ←', 'TOP SKILLS': 'أفضل السكلز', 'TOP AGENTS': 'أفضل الإيجنتس',
  'TOP COMMANDS': 'أفضل الأوامر', 'TOP MCPS': 'أفضل MCPs', 'TOP SETTINGS': 'أفضل الإعدادات', 'TOP HOOKS': 'أفضل الهوكس',
  'Components': 'المكونات', 'Agents vs humans': 'إيجنتس مقابل بشر',
  'What developers install with Claude Code, and what is growing': 'وش يثبت المطورين مع Claude Code، ووش اللي ينمو',
  'Jobs Requiring Claude Code': 'وظائف تطلب Claude Code', 'Certifications & Courses': 'شهادات ودورات',
  'view all': 'عرض الكل', 'Using Claude Code': 'تستخدم Claude Code', 'Certifications & courses': 'شهادات ودورات',
  // Component page
  'Add to stack': 'أضف للستاك', 'Save': 'حفظ', 'Saved': 'محفوظ', 'Save to collection': 'احفظ في مجموعة',
  'Files': 'الملفات', 'Security scan': 'الفحص الأمني', 'Compatibility': 'التوافق', 'View on GitHub': 'افتح في GitHub',
  'Install': 'التثبيت', 'View source on GitHub': 'المصدر في GitHub', 'Version': 'الإصدار',
  'Author': 'الكاتب', 'License': 'الرخصة', 'Languages': 'اللغات', 'Code': 'الكود', 'Preview': 'معاينة',
  'Copy': 'نسخ', 'Copied': 'تم النسخ', 'Copied!': 'تم النسخ!', 'Next step': 'الخطوة الجاية',
  'Copy install command': 'انسخ أمر التثبيت', 'Read the report': 'اقرأ التقرير', 'Outline': 'المحتويات',
  'ON THIS PAGE': 'في هذي الصفحة', 'On this page': 'في هذي الصفحة', 'downloads': 'تحميل', 'download': 'تحميل',
  'No downloads yet': 'ما فيه تحميلات للحين', 'Source ↗': 'المصدر ↗', 'Search in document': 'ابحث في المستند',
  // Stack / cart
  'Stack Builder': 'بناء الستاك', 'Your stack is empty': 'الستاك فاضي',
  'Browse components and click the': 'تصفح المكونات واضغط زر',
  'button to add them to your stack for easy installation.': 'عشان تضيفها للستاك وتثبتها بأمر واحد.',
  'Clear all': 'مسح الكل', 'Save stack': 'احفظ الستاك', 'Install command': 'أمر التثبيت',
  // My components
  'New collection': 'مجموعة جديدة', 'Create': 'إنشاء', 'Cancel': 'إلغاء', 'Rename': 'إعادة تسمية', 'Delete': 'حذف',
  'Share': 'مشاركة', 'Remove': 'إزالة', 'components': 'المكونات',
};

const RULES: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^([\d,٬]+) components$/, (m) => `${m[1]} مكون`],
  [/^([\d,٬]+) Claude Skills$/, (m) => `${m[1]} سكل لـ Claude`],
  [/^([\d,٬]+) collections$/, (m) => `${m[1]} مجموعة`],
  [/^([\d,٬.]+[kKM]?) installers$/, (m) => `${m[1]} مثبت`],
  [/^([\d,٬.]+[kKM]?) installs$/, (m) => `${m[1]} تثبيت`],
  [/^([\d,٬]+) files?$/, (m) => `${m[1]} ملف`],
  [/^([\d,٬]+) skills?$/, (m) => `${m[1]} سكل`],
  [/^Full (\w+) ranking →$/, (m) => `الترتيب الكامل ←`],
];

export function lang(): 'ar' | 'en' {
  try { return localStorage.getItem('ctm-lang') === 'en' ? 'en' : 'ar'; } catch { return 'ar'; }
}

function tr(s: string): string | null {
  const key = s.trim();
  if (!key) return null;
  const hit = AR[key];
  if (hit) return s.replace(key, hit);
  if (key.length > 40) {
    const d = (AR_DESC as Record<string, string>)[fnv(key)];
    if (d) return d;
  }
  for (const [re, fn] of RULES) {
    const m = key.match(re);
    if (m) return s.replace(key, fn(m));
  }
  return null;
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'KBD']);

const ready = new WeakSet<Element>();
function islandReady(n: Node): boolean {
  const el = (n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest('astro-island');
  return !el || ready.has(el);
}

function walk(root: Node, skipIslands = false) {
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || SKIP.has(p.tagName) || p.closest(skipIslands ? '.markdown-body, .prose, [data-no-i18n], pre, code, astro-island' : '.markdown-body, .prose, [data-no-i18n], pre, code, astro-island[ssr]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  while (tw.nextNode()) nodes.push(tw.currentNode as Text);
  for (const n of nodes) {
    const v = tr(n.nodeValue ?? '');
    if (v && v !== n.nodeValue) n.nodeValue = v;
  }
  if (root instanceof Element || root instanceof Document) {
    (root as ParentNode).querySelectorAll?.('[placeholder],[title],[aria-label],[data-tooltip]').forEach((el) => {
      if (el.closest(skipIslands ? 'astro-island' : 'astro-island[ssr]')) return;
      for (const a of ['placeholder', 'title', 'aria-label', 'data-tooltip']) {
        const val = el.getAttribute(a);
        if (val) { const v = tr(val); if (v) el.setAttribute(a, v); }
      }
    });
  }
}

export function initI18n() {
  const l = lang();
  const html = document.documentElement;
  html.lang = l;
  html.dir = l === 'ar' ? 'rtl' : 'ltr';
  if (l !== 'ar') return;
  // Page text now; each React island only once it has finished hydrating.
  walk(document.body, true);
  const later = (el: Element) => {
    const go = () => setTimeout(() => { if (el.isConnected && !el.hasAttribute('ssr')) { ready.add(el); walk(el); } }, 600);
    (window as any).requestIdleCallback ? (window as any).requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 900);
  };
  document.querySelectorAll('astro-island:not([ssr])').forEach(later);
  let pending = false;
  const queue = new Set<Node>();
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'attributes') {
        // React may still be hydrating when Astro drops [ssr]; wait before touching it.
        const el = m.target as Element;
        if (!el.hasAttribute('ssr')) {
          const go = () => setTimeout(() => { if (el.isConnected) { ready.add(el); walk(el); } }, 600);
          (window as any).requestIdleCallback ? (window as any).requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 900);
        }
        continue;
      }
      if (!islandReady(m.target)) continue;
      if (m.type === 'characterData') queue.add(m.target.parentNode ?? m.target);
      m.addedNodes.forEach((n) => queue.add(n.nodeType === 3 ? (n.parentNode ?? n) : n));
    }
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const list = [...queue]; queue.clear();
      list.forEach((n) => n.isConnected && islandReady(n) && walk(n));
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['ssr'] });
}

export function toggleLang() {
  try { localStorage.setItem('ctm-lang', lang() === 'ar' ? 'en' : 'ar'); } catch { /* ignore */ }
  location.reload();
}
