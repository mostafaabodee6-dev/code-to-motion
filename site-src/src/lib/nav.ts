// Shared site navigation: the top bar (SkiloNav.astro) and the phone drawer (Sidebar.astro) use the same lists.
export type NavLink = { href: string; en: string; ar: string };
// Five main paths only; everything else sits under "More" so the bar stays readable on small screens.
export const MAIN_NAV: NavLink[] = [
  { href: '/explore/', en: 'Explore', ar: 'استكشف' },
  { href: '/goals/', en: 'By goal', ar: 'حسب هدفك' },
  { href: '/best/', en: 'Best', ar: 'الأفضل' },
  { href: '/connect/', en: 'Connect MCP', ar: 'اربط MCP' },
  { href: '/my-library/', en: 'My Library', ar: 'مكتبتي' },
];
export const MORE_NAV: Array<[string, NavLink[]]> = [
  ['Components|المكونات', [
    { href: '/skills/', en: 'Skills', ar: 'السكلز' },
    { href: '/agents/', en: 'Agents', ar: 'الإيجنتس' },
    { href: '/commands/', en: 'Commands', ar: 'الأوامر' },
    { href: '/mcp-servers/', en: 'MCP servers', ar: 'خوادم MCP' },
    { href: '/plugins/', en: 'Plugins', ar: 'البلقنز' },
    { href: '/hooks/', en: 'Hooks', ar: 'الهوكس' },
    { href: '/settings/', en: 'Settings', ar: 'الإعدادات' },
    { href: '/instructions/', en: 'Instructions & rules', ar: 'التعليمات والقواعد' },
    { href: '/extensions/', en: 'Extensions', ar: 'الإضافات' },
    { href: '/powers/', en: 'Kiro Powers', ar: 'باورز Kiro' },
  ]],
  ['Browse|تصفح', [
    { href: '/new/', en: "What's new", ar: 'الجديد' },
    { href: '/categories/', en: 'Categories', ar: 'التصنيفات' },
    { href: '/packs/', en: 'Packs', ar: 'حزم جاهزة' },
    { href: '/for/', en: 'By AI tool', ar: 'حسب أداتك' },
    { href: '/topics/', en: 'By topic', ar: 'حسب الموضوع' },
    { href: '/compare/', en: 'Compare', ar: 'قارن' },
    { href: '/originals/', en: 'Skilo Originals', ar: 'من Skilo' },
    { href: '/collections/', en: 'Collections', ar: 'المجموعات' },
    { href: '/prompts/', en: 'Prompts', ar: 'البرومبتات' },
    { href: '/prompt-builder/', en: 'Prompt Builder', ar: 'منشئ البرومبت' },
    { href: '/workflows/', en: 'Workflows', ar: 'سير العمل' },
    { href: '/templates/', en: 'Templates', ar: 'القوالب' },
    { href: '/tools/', en: 'Tools & libraries', ar: 'الأدوات والمكتبات' },
    { href: '/examples/', en: 'Examples', ar: 'الأمثلة' },
    { href: '/tutorials/', en: 'Tutorials', ar: 'الدروس' },
    { href: '/arabic/', en: 'Arabic content', ar: 'محتوى عربي أصلي' },
  ]],
  ['Learn|تعلّم', [
    { href: '/start/', en: 'Getting started', ar: 'ابدأ هنا' },
    { href: '/docs/', en: 'Documentation', ar: 'التوثيق' },
    { href: '/faq/', en: 'FAQ', ar: 'الأسئلة الشائعة' },
    { href: '/changelog/', en: 'Changelog', ar: 'سجل التغييرات' },
  ]],
  ['Skilo|Skilo', [
    { href: '/sources/', en: 'Sources', ar: 'المصادر' },
    { href: '/design-system/', en: 'Design system', ar: 'نظام التصميم' },
    { href: '/about', en: 'About', ar: 'عن Skilo' },
    { href: '/submit/', en: 'Submit your skill', ar: 'ارفع السكل حقك' },
    { href: '/suggest/', en: 'Suggest', ar: 'اقترح' },
    { href: '/report/', en: 'Report an issue', ar: 'بلّغ عن مشكلة' },
    { href: '/licenses/', en: 'Licenses', ar: 'التراخيص' },
    { href: '/privacy/', en: 'Privacy', ar: 'الخصوصية' },
    { href: '/terms/', en: 'Terms', ar: 'الشروط' },
  ]],
];
