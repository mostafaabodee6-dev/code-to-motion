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

## الصفحة الرئيسية الجديدة — مكتبة Claude Code Templates
- `index.html` صارت نسخة من [claude-code-templates](https://github.com/davila7/claude-code-templates) لـ Daniel (San) Ávila (رخصة MIT، نصها في `LICENSE` ولازم يبقى).
- الرئيسية القديمة (مكتبة الورشة والعد التنازلي والمعرض) انتقلت إلى `library.html`، وروابط «الرئيسية» في `workshop/` و`arena/` توديك لها.
- ملفات النسخة: `component.html`، `plugin.html`، `trending.html`، `workflows.html`، `components.json`، ومجلدات `css/` و`js/` و`static/` و`images/`.
- انشال من الأصل: التحليلات والرعاة والمدونة والنشرة والتعليقات، والروابط صارت تشتغل على GitHub Pages (`?type=agents` بدل `/agents`).
