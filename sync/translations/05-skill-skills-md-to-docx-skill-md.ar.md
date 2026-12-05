# تحويل Markdown إلى Word ‏(.docx)

يحوّل ملفات Markdown ‏(`.md`) إلى مستندات Word ‏(`.docx`) بتنسيق احترافي مع صور PNG مدمجة. يستخدم **JavaScript فقط** عبر حزمتي npm ‏`docx` و`marked`، بدون Pandoc ولا LibreOffice ولا أي برنامج أصلي.

## طريقة التحويل

```bash
# Install dependencies (one-time, from the scripts folder)
cd skills/md-to-docx/scripts && npm install

# Convert (run from workspace root)
node skills/md-to-docx/scripts/md-to-docx.mjs <input.md> [output.docx]
```

إذا ما حددت `output.docx` يصير الاسم الافتراضي `<اسم-الملف-المدخل>.docx` في المجلد الحالي.

## محتويات مجلد السكل

| الملف | الغرض |
|------|---------|
| `SKILL.md` | ملف التعليمات هذا |
| `scripts/md-to-docx.mjs` | محوّل Markdown إلى Word بـ Node.js |
| `scripts/package.json` | الاعتماديات (`docx` و`marked`) |

## المتطلبات

| المتطلب | الإصدار | ملاحظات |
|-------------|---------|-------|
| **Node.js** | 18+ | بيئة التشغيل المطلوبة |
| **`docx`** | 9+ | مولّد مستندات Word بـ JavaScript |
| **`marked`** | 15+ | محلّل Markdown |

بدون برامج أصلية، وبدون تثبيت على مستوى النظام. يشتغل على ويندوز وماك ولينكس.

## المزايا

المحوّل:

- **يقرأ بيانات YAML في أول الملف**: يستخدم `title` و`date` و`version` و`audience` لصفحة العنوان
- **يسوي صفحة عنوان**: فيها اسم المشروع والعنوان الفرعي والتاريخ والإصدار والجمهور
- **يسوي فهرس محتويات**: من العناوين H1 إلى H3
- **يدمج صور PNG**: يحل روابط `![alt](path)` نسبةً لملف `.md` المدخل، ويقرأ الصورة ويدمجها داخل مستند Word
- **مخرجات منسقة**: خط Calibri، وعناوين ملونة (`#1F3864`)، وجداول بصفوف متناوبة الألوان، وكتل كود بخط Consolas
- **يتعامل مع كل عناصر Markdown**: العناوين والفقرات والجداول وكتل الكود والقوائم والصور والروابط والخطوط الفاصلة

## دمج الصور

المحوّل يدمج تلقائيًا صور PNG المذكورة في Markdown:

```markdown
![High-Level Architecture](diagrams/high-level-architecture.drawio.png)
```

مسار الصورة يُحسب **نسبةً لملف Markdown المدخل**. تُقرأ الصورة، وتُستخرج أبعادها من ترويسة PNG، وتُصغَّر عشان تدخل في عرض 6 إنش مع الحفاظ على النسبة.

إذا ما لقى ملف الصورة، يحط مكانها `[Image not found: <path>]`.

## صيغة البيانات في أول الملف

```yaml
---
title: Project Name — Project Summary
date: 2025-01-15
version: 1.0
audience: Engineering Team, Architects, Stakeholders
---
```

العنوان ينقسم عند `—` أو `–` إلى عنوان رئيسي وعنوان فرعي في صفحة العنوان.
