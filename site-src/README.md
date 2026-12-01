# مصدر الصفحة الرئيسية (Astro)

نسخة معدلة من `dashboard/` في [claude-code-templates](https://github.com/davila7/claude-code-templates) (MIT).

## البناء
1. انسخ مجلد `public/` من `dashboard/public` في الريبو الأصلي لهنا.
2. `npm install` ثم `npx astro build`
3. `python3 rebase.py dist` (يضيف `/code-to-motion` لكل الروابط)
4. انسخ محتوى `dist/` لجذر الريبو (بدون ما تلمس `logo.png` و`library.html` و`workshop/` و`arena/` و`admin.html`).
