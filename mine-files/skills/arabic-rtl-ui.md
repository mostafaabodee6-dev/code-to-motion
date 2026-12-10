---
name: arabic-rtl-ui
description: "Build and fix right-to-left (RTL) Arabic interfaces in HTML, CSS, Tailwind and React: dir, logical properties, mixed Arabic/English text, numbers, icons, fonts and forms. بناء وإصلاح واجهات عربية من اليمين لليسار في HTML وCSS وTailwind وReact."
---

# الواجهات العربية من اليمين لليسار (RTL)

استخدم هذا السكل لما يبني المستخدم واجهة عربية، أو يضيف العربي لموقع إنجليزي، أو عنده مشكلة في اتجاه النص أو ترتيب العناصر.

## الأساس

1. حط الاتجاه على مستوى الصفحة:
   ```html
   <html lang="ar" dir="rtl">
   ```
   لو الموقع ثنائي اللغة، غيّر `lang` و `dir` مع اللغة، ولا تعتمد على CSS بس.
2. لا تستخدم `text-align: right` و `float: right` لقلب الصفحة. استخدم الخصائص المنطقية تحت.

## الخصائص المنطقية في CSS

استبدل الاتجاهات الثابتة بالمنطقية، عشان التصميم ينقلب لحاله:

| بدل | استخدم |
|---|---|
| `margin-left` / `margin-right` | `margin-inline-start` / `margin-inline-end` |
| `padding-left` | `padding-inline-start` |
| `left` / `right` | `inset-inline-start` / `inset-inline-end` |
| `text-align: left` | `text-align: start` |
| `border-left` | `border-inline-start` |
| `border-top-left-radius` | `border-start-start-radius` |

في Tailwind (الإصدار 3.3 وفوق): `ms-4` و `me-4` و `ps-4` و `pe-4` و `start-0` و `end-0` و `text-start`، ولما تحتاج استثناء: `rtl:` و `ltr:`.

Flexbox و Grid ينقلبون تلقائياً مع `dir="rtl"`، فلا تعكسهم يدوياً بـ `flex-row-reverse`.

## النص المختلط (عربي وإنجليزي)

- اللي يكون فيه كلمات إنجليزية أو أرقام داخل جملة عربية ممكن يطلع بترتيب غلط، خصوصاً مع علامات الترقيم في آخر الجملة.
- لف الأجزاء الإنجليزية أو المحتوى اللي يجي من المستخدم بـ `<bdi>`:
  ```html
  <p>كتب <bdi>{username}</bdi> تعليق جديد</p>
  ```
- الإيميل والروابط والأكواد والأرقام الطويلة: `dir="ltr"` عليها.
- حقول الإدخال: `dir="auto"` عشان الحقل ياخذ اتجاه أول حرف يكتبه المستخدم. حقول الإيميل والجوال والرابط: `dir="ltr"`.

## الأيقونات

- اعكس الأيقونات اللي لها اتجاه: أسهم التالي والسابق، والرجوع، والقوائم المنسدلة الجانبية.
  ```css
  [dir="rtl"] .icon-directional { transform: scaleX(-1); }
  ```
- لا تعكس: علامة الصح، والساعة، والتشغيل ▶ (في مشغلات الفيديو غالباً يبقى كما هو)، والشعارات.

## الأرقام والتواريخ

- اختر بين الأرقام الغربية (123) والعربية الهندية (١٢٣) حسب الجمهور. الغربية هي الأكثر استخداماً في واجهات المواقع والتطبيقات.
- استخدم `Intl.NumberFormat('ar-SA')` و `Intl.DateTimeFormat`، وللأرقام الغربية أضف `-u-nu-latn` (مثل `ar-SA-u-nu-latn`).
- العملة: `new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR' })`.

## الخطوط

- خطوط عربية مجانية وواضحة: IBM Plex Sans Arabic، و Noto Sans Arabic، و Noto Naskh Arabic، و Tajawal، و Cairo.
- العربي يحتاج ارتفاع سطر أكبر من الإنجليزي (حوالي `line-height: 1.7`).
- لا تستخدم `letter-spacing` على النص العربي، لأنه يفصل الحروف المتصلة.
- لا تستخدم `text-transform: uppercase` على عناوين ممكن تكون عربية.

## React

- مرر `dir` من إعدادات اللغة للعنصر الأعلى.
- مكتبات الواجهة (MUI و Radix وغيرها) لها إعدادات RTL خاصة: ارجع لتوثيقها.

## الفحص قبل التسليم

1. افتح الصفحة بالاتجاهين وقارن.
2. جرب نص عربي فيه كلمة إنجليزية ورقم وعلامة استفهام في الآخر.
3. جرب حقول النماذج بالكتابة العربية والإنجليزية.
4. تأكد إن الأسهم تشير للاتجاه الصح.
