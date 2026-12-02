export type Card = { id: string; n: string; y: string; d: string; a: string | 0; s: string; l: string; c?: string; o?: number; f?: string };
export type Best = { criteria_v: number; date: string; reviewed?: string; all: Card[]; cats: Record<string, Card[]>; tools: Record<string, { name: string; eligible: number; skills_dir?: string; top: Card[]; cats: Record<string, Card[]> }> };
export const CAT: Record<string, [string, string]> = {
  'video-motion': ['Video & Motion', 'الفيديو والموشن'], design: ['Design & Creativity', 'التصميم والإبداع'], development: ['Development', 'البرمجة'],
  ai: ['AI & Agents', 'الذكاء الاصطناعي والوكلاء'], data: ['Data & Analytics', 'البيانات والتحليلات'], security: ['Security & Quality', 'الأمان والجودة'],
  automation: ['Automation & Deployment', 'الأتمتة والنشر'], business: ['Business & Marketing', 'الأعمال والتسويق'],
  productivity: ['Productivity & Documents', 'الإنتاجية والمستندات'], education: ['Education & Research', 'التعليم والبحث'],
};
export const CRITERIA: [string, string][] = [
  ['Copied text passed Skilo’s static scan with no findings', 'نصه المنسوخ عدّى فحص Skilo بدون أي ملاحظة'],
  ['License allows copying (shown on each card)', 'ترخيصه يسمح بالنسخ (مكتوب على كل بطاقة)'],
  ['Marked native or compatible with the tool', 'مذكور أنه يشتغل مع الأداة (أصلي أو متوافق)'],
  ['From an official publisher, a Skilo Original, or reviewed by Skilo', 'من ناشر رسمي أو من أعمال Skilo أو راجعناه'],
  ['Quality score 80/100 or more (text, description, license, compatibility)', 'درجة جودة 80 من 100 أو أكثر (نص ووصف وترخيص وتوافق)'],
  ['Ranked by quality, type, hand-picked goal items first, at most 3 per source', 'الترتيب حسب الجودة والنوع، والمختارة يدويًا في صفحات الأهداف أولًا، وبحد أقصى 3 من كل مصدر'],
  ['Category lists: the category must show in the item’s own title; same-title copies listed once', 'قوائم الفئات: لازم الفئة تبان في عنوان العنصر نفسه، والنسخ بنفس العنوان تظهر مرة وحدة'],
  ['Editor review: items in the wrong category are removed by hand (sync/best-review.json)', 'مراجعة يدوية: نشيل العناصر اللي في فئة غلط (sync/best-review.json)'],
];
