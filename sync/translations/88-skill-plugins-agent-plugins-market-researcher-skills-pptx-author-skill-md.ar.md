# pptx-author: كتابة عروض PowerPoint كملفات

استخدم هذي السكل لما تشتغل **بدون واجهة** (وضع الوكيل المُدار / CMA) وتحتاج تسلّم عرض PowerPoint **كملف**، بدل ما تعدل مستند مفتوح عن طريق `mcp__office__powerpoint_*`.

## شروط المخرجات

- اكتب في `./out/<name>.pptx`. أنشئ `./out/` إذا مو موجود.
- رجّع المسار النسبي في رسالتك الأخيرة عشان طبقة التنسيق تقدر تجمعه.

## طريقة بناء العرض

اكتب سكربت Python قصير وشغّله بـ Bash. استخدم `python-pptx`:

```python
from pptx import Presentation
from pptx.util import Inches, Pt

prs = Presentation("./templates/firm-template.pptx")  # if a template is provided
# or: prs = Presentation()

slide = prs.slides.add_slide(prs.slide_layouts[5])    # title-only
slide.shapes.title.text = "Valuation Summary"
# ... add tables / charts / text boxes ...

prs.save("./out/pitch-<target>.pptx")
```

## الأعراف (نفس سكل `pitch-deck` في Office المباشر)

- **فكرة وحدة لكل شريحة.** العنوان يقول الخلاصة، والمحتوى يدعمها.
- **كل رقم يرجع للنموذج.** إذا الرقم من `./out/model.xlsx`، اكتب في الحاشية الورقة والخلية.
- **استخدم قالب الشركة** إذا موجود في `./templates/`؛ وإلا التخطيطات الافتراضية.
- **الرسوم البيانية**: فضّل تدمج صورة PNG مرسومة من النموذج بدل رسوم pptx الأصلية لما تكون الدقة مهمة.
- **بدون إرسال خارجي.** هذي السكل تكتب ملف؛ وما ترسل إيميل ولا ترفع شي أبدًا.

## متى ما تستخدمها

إذا أدوات `mcp__office__powerpoint_*` متوفرة (وضع إضافات Cowork)، استخدمها بدالها: تشتغل على مستند المستخدم المفتوح مع نقاط مراجعة. هذي السكل البديل اللي ينتج ملف في التشغيل بدون واجهة.

(ملاحظة من Skilo: للعروض العربية في python-pptx: اضبط اتجاه الفقرات من اليمين لليسار واستخدم خط يدعم العربي.)
