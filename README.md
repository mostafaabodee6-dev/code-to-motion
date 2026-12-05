# Skilo · skilo.site

فهرس مجاني بالعربي والإنجليزي للسكلز والبرومبتات والإيجنتس وخوادم MCP لأدوات الذكاء الاصطناعي، إعداد عبدالرحمن مصطفى ([@mostafaabodee8](https://x.com/mostafaabodee8)).
كل عنصر معه مصدره وترخيصه والأدوات اللي يشتغل معها وفحص أمان.

- الموقع مبني على [claude-code-templates](https://github.com/davila7/claude-code-templates) لـ Daniel (San) Ávila (رخصة MIT، نصها في `LICENSE` ولازم يبقى).
- المصدر في `site-src/`، وطريقة البناء مكتوبة هناك.
- المزامنة اليومية في `sync/skilo_sync.py` والبيانات الناتجة في `hub/`.

## لوحة الإدارة

افتح `https://skilo.site/admin.html` واكتب إيميل المشرف، ويوصلك رابط دخول. فيها الإحصائيات، والاقتراحات، والسكلز المرفوعة، وعمليات البحث اللي ما لقت نتيجة.
البيانات في Supabase، والحماية مفعّلة في قاعدة البيانات نفسها (Row Level Security). لإضافة مشرف ثاني، أضف إيميله لجدول `admins` من لوحة Supabase.

## تعديلات سريعة
- **اختيارات عبدالرحمن:** `site-src/src/data/picks.json` (اكتب رأيك في `note` و`noteEn`).
- **من صنعي:** صفحات `/mine/` تنبني من `kit/06-AI-Skills.zip` و`kit/07-AI-Agents.zip` عن طريق `site-src/scripts/gen-mine.py`.
- **صور المشاركة:** `site-src/scripts/gen-og.py` يرسم صور `/og/`.
- **الترجمات العربية الكاملة:** `sync/translations/` مع `index.json`.

## النشر
- **Cloudflare Workers (skilo.site):** `wrangler.jsonc` + `cloudflare/worker.js`. ملفات الريبو تنخدم من جذر الدومين، والروابط القديمة اللي تبدأ باسم الريبو تتحول للجديدة.
- **`.assetsignore`:** ملفات ما تنرفع لـ Cloudflare (المصدر والإعدادات والاختبارات)، وما تنحذف من الريبو.
- **الملفات فوق 25 ميجا** (حد Cloudflare) تنزل من GitHub Releases، والـ workflow `kit-release.yml` يرفعها تلقائيًا.
- **GitHub Pages** يحوّل الزوار تلقائيًا لـ skilo.site.
