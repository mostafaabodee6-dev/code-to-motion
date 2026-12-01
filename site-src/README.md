# مصدر الصفحة الرئيسية (Astro)

نسخة معدلة من `dashboard/` في [claude-code-templates](https://github.com/davila7/claude-code-templates) (MIT).

## البناء
1. انسخ مجلد `public/` من `dashboard/public` في الريبو الأصلي لهنا.
2. `python3 zero.py public` (يصفّر التحميلات في البيانات)
3. `npm install` ثم `npx astro build`
4. `python3 post.py dist` (يصلح روابط وثائق Google في بعض الصفحات)
5. انسخ محتوى `dist/` لجذر الريبو (بدون ما تلمس `logo.png` و`library.html` و`workshop/` و`arena/` و`admin.html`).

## Supabase
- `supabase.sql`: جداول عداد التحميلات و«مكوناتي». تتشغل مرة وحدة في SQL Editor.
- الاتصال في `src/lib/ctm-supabase.ts` (نفس مشروع الورشة).
- العربي/الإنجليزي في `src/lib/ctm-i18n.ts`: أضف أي ترجمة في القاموس `AR`.

## Skilo Hub (المصادر الـ 28)
- `sync/sources.json`: سجل المصادر. `sync/compat.json`: التوافق مع الأدوات ومراجعه الرسمية. `sync/collections.json`: قواعد المجموعات.
- `python3 sync/skilo_sync.py` يولد `hub/` (الفهرس والعناصر وتقرير المصادر). `python3 sync/validate_hub.py` يفحصه قبل النشر.
- المزامنة تشتغل يوميًا من `.github/workflows/skilo-sync.yml`.
- صفحات Astro تقرأ `hub/` وقت البناء من `../code-to-motion/hub` أو من المتغير `SKILO_HUB`.
- الموقع يشتغل من جذر الدومين skilo.site فقط (بدون GitHub Pages). الروابط القديمة `/code-to-motion/...` تتحول تلقائيًا.
- الفحوصات: `python3 tests/check_site.py` (تشتغل تلقائيًا مع كل رفع).
