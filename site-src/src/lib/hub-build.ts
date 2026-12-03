// Build-time access to the synced data (hub/ at the repo root). Set SKILO_HUB to point elsewhere.
import fs from 'node:fs';
import path from 'node:path';
const DIR = process.env.SKILO_HUB || (fs.existsSync(path.resolve(process.cwd(), '../hub/meta.json')) ? path.resolve(process.cwd(), '../hub') : path.resolve(process.cwd(), '../code-to-motion/hub'));
export const HUB_REPO_ROOT = path.resolve(DIR, '..');
export function hubJSON<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf-8')) as T; } catch { return fallback; }
}
export const hubFiles = (rx: RegExp): string[] => { try { return fs.readdirSync(DIR).filter((f) => rx.test(f)); } catch { return []; } };
export type BuildMeta = { generated: number; total: number; by_type: Record<string, number>; categories: { id: string; en: string; ar: string; count: number }[]; tools: { id: string; name: string; docs: string }[]; compat_sources: { title: string; url: string }[]; review_queue: number; sources: number };
export const buildMeta = () => hubJSON<BuildMeta>('meta.json', { generated: 0, total: 0, by_type: {}, categories: [], tools: [], compat_sources: [], review_queue: 0, sources: 0 });
export const CATEGORY_TEXT: Record<string, { en: string; ar: string }> = {
  'video-motion': { en: 'Make videos, animation, motion graphics and audio with code and AI.', ar: 'صناعة الفيديو والأنيميشن والموشن جرافيك والصوت بالكود والذكاء الاصطناعي.' },
  design: { en: 'Interfaces, design systems, brand, typography and accessibility.', ar: 'الواجهات وأنظمة التصميم والهوية والخطوط وسهولة الوصول.' },
  ai: { en: 'Agents, prompts, models, RAG, evaluation and MCP.', ar: 'الإيجنتس والبرومبتات والنماذج و RAG والتقييم و MCP.' },
  data: { en: 'Databases, SQL, spreadsheets, scraping and analysis.', ar: 'قواعد البيانات و SQL والجداول وجمع البيانات وتحليلها.' },
  security: { en: 'Security reviews, testing, debugging and code quality.', ar: 'مراجعة الأمان والاختبار وإصلاح الأخطاء وجودة الكود.' },
  automation: { en: 'CI/CD, cloud, containers, deployment and workflow automation.', ar: 'CI/CD والسحابة والحاويات والنشر وأتمتة سير العمل.' },
  business: { en: 'Marketing, SEO, sales, product, finance and careers.', ar: 'التسويق و SEO والمبيعات والمنتج والمالية والوظائف.' },
  productivity: { en: 'Documents, slides, email, notes and everyday tasks.', ar: 'المستندات والعروض والبريد والملاحظات والمهام اليومية.' },
  education: { en: 'Research, science, learning and clear explanations.', ar: 'البحث والعلوم والتعلم والشرح الواضح.' },
  development: { en: 'Programming languages, frameworks, APIs, mobile and web.', ar: 'لغات البرمجة والأطر و API والجوال والويب.' },
};
