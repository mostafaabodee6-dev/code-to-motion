# CODE TO MOTION · مكتبة الأدوات

موقع ورشة **CODE TO MOTION**، إعداد عبدالرحمن مصطفى ([@mostafaabodee8](https://x.com/mostafaabodee8)).
فيه مكتبة Skills ووكلاء وأوامر وبرومبتات، وأدوات تجربة لايف لـ Remotion، ودروس الورشة، ومشروع جاهز للتحميل.

## لوحة الإدارة

افتح `admin.html` (مثلًا `https://mostafaabodee6-dev.github.io/code-to-motion/admin.html`)، واكتب إيميل المشرف، ويوصلك رابط دخول.
- **الأعمال:** اللي يرفعه الحضور ينحفظ مخفي. تقدر تعتمده أو ترفضه أو تحذفه، وما يظهر في المعرض إلا المعتمد.
- **المشتركين:** إيميلات النشرة تشوفها أنت بس، وتنسخها أو تصدّرها CSV.
- **الورشة الجاية:** العنوان والموعد والرابط، وتظهر في الصفحة الرئيسية مع العد التنازلي.

البيانات محفوظة في Supabase (مشروع «Code to motion»)، والحماية مفعّلة في قاعدة البيانات نفسها (Row Level Security).
لإضافة مشرف ثاني، أضف إيميله لجدول `admins` من لوحة Supabase.

### المصطلحات وأدواتي و«جرّب تطلب» — `extras.js`
- **مصطلح جديد:** أضف سطر في `glossary`.
- **رأيك في أداة:** اكتبه في `opinion` (عربي) و `opinionEn` (إنجليزي) تحت الأداة، ويظهر في صفحة «أدواتي».
- **فكرة جديدة لـ«جرّب تطلب»:** أضف عنصر في `tryAsk`.

### المكتبة — `catalog.js`
كل Skill ووكيل وأمر وبرومبت مكتوب هنا. انسخ أي عنصر وعدّله. والنص الإنجليزي في `catalog_en.js`.

## ملفات
- `code-to-motion.zip`: مشروع الورشة (Remotion).
- `final.mp4`: فيديو المشروع النهائي.

## الصفحة الرئيسية — Skilo (skilo.site)
- الرئيسية وكل صفحات `skills/` و`agents/` و`component/`… هي موقع **Skilo**، مبني على [claude-code-templates](https://github.com/davila7/claude-code-templates) لـ Daniel (San) Ávila (رخصة MIT، نصها في `LICENSE` ولازم يبقى).
- المصدر في `site-src/`، وطريقة البناء مكتوبة هناك.
- **اختيارات عبدالرحمن:** عدّل `site-src/src/data/picks.json` (اكتب رأيك في `note` و`noteEn`).
- **ابدأ من هنا:** `site-src/src/data/start-here.json`.
- **إحصائيات الزيارات والتحميلات:** تبويب «إحصائيات Skilo» في `admin.html`.
- **الاقتراحات:** تبويب «اقتراحات Skilo» في `admin.html` (من صفحة `/suggest/`).
- **من صنعي:** صفحات `/mine/` تنبني من `kit/06-AI-Skills.zip` و`kit/07-AI-Agents.zip` عن طريق `site-src/scripts/gen-mine.py`.
- **صور المشاركة:** `site-src/scripts/gen-og.py` يرسم صور `/og/`.
- مكتبة الورشة القديمة صارت `library.html`.

## النشر
- **Cloudflare Workers (skilo.site):** `wrangler.jsonc` + `cloudflare/worker.js`. نفس ملفات الريبو تنخدم من جذر الدومين، والـ Worker يشيل `/code-to-motion` من الروابط، ويحول الروابط القديمة `/code-to-motion/...` للجديدة.
- **`.assetsignore`:** ملفات ما تنرفع لـ Cloudflare (المصدر والإعدادات والاختبارات)، وما تنحذف من الريبو.
- **الملفات فوق 25 ميجا** (حد Cloudflare): `kit/CODE-TO-MOTION-KIT.zip` ينزل من [GitHub Releases](https://github.com/mostafaabodee6-dev/code-to-motion/releases/tag/kit-v1)، والـ workflow `kit-release.yml` يرفعه تلقائيًا كل ما تغير الملف.
- **GitHub Pages** شغال زي ما هو على `mostafaabodee6-dev.github.io/code-to-motion/`.
