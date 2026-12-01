# مصدر الصفحة الرئيسية (Astro)

نسخة معدلة من `dashboard/` في [claude-code-templates](https://github.com/davila7/claude-code-templates) (MIT).

## البناء
1. انسخ مجلد `public/` من `dashboard/public` في الريبو الأصلي لهنا.
2. `python3 zero.py public` (يصفّر التحميلات في البيانات)
3. `npm install` ثم `npx astro build`
4. `python3 rebase.py dist` (يضيف `/code-to-motion` لكل الروابط)
5. انسخ محتوى `dist/` لجذر الريبو (بدون ما تلمس `logo.png` و`library.html` و`workshop/` و`arena/` و`admin.html`).

## Supabase
- `supabase.sql`: جداول عداد التحميلات و«مكوناتي». تتشغل مرة وحدة في SQL Editor.
- الاتصال في `src/lib/ctm-supabase.ts` (نفس مشروع الورشة).
- العربي/الإنجليزي في `src/lib/ctm-i18n.ts`: أضف أي ترجمة في القاموس `AR`.
