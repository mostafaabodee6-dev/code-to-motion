# Nano Banana Pro عبر OpenRouter

## نظرة عامة

ولّد أو عدّل الصور عن طريق OpenRouter باستخدام النموذج `google/gemini-3-pro-image-preview`. يدعم التوليد من وصف بس، وتعديل صورة وحدة، ودمج أكثر من صورة.

### التوليد من وصف بس

```
uv run {baseDir}/scripts/generate_image.py \
  --prompt "A cinematic sunset over snow-capped mountains" \
  --filename sunset.png
```

### تعديل صورة وحدة

```
uv run {baseDir}/scripts/generate_image.py \
  --prompt "Replace the sky with a dramatic aurora" \
  --input-image input.jpg \
  --filename aurora.png
```

### دمج أكثر من صورة

```
uv run {baseDir}/scripts/generate_image.py \
  --prompt "Combine the subjects into a single studio portrait" \
  --input-image face1.jpg \
  --input-image face2.jpg \
  --filename composite.png
```

## الدقة

- استخدم `--resolution` بقيمة `1K` أو `2K` أو `4K`.
- الافتراضي `1K` إذا ما حددت.

## تخصيص تعليمات النظام

السكل تقرأ تعليمات نظام اختيارية من `assets/SYSTEM_TEMPLATE`. هذا يخليك تخصص طريقة توليد الصور بدون ما تعدل الكود.

## السلوك والقيود

- يقبل حتى 3 صور مدخلة بتكرار `--input-image`.
- `--filename` يقبل مسارات نسبية (يحفظ في المجلد الحالي) أو مسارات كاملة.
- إذا رجع أكثر من صورة، يضيف `-1` و`-2` وهكذا لاسم الملف.
- اطبع `MEDIA: <path>` لكل صورة محفوظة. لا ترجع تقرأ الصور داخل الرد.

## حل المشاكل

إذا السكربت طلع بقيمة غير صفر، قارن stderr بهالعوائق الشائعة:

| العَرَض | الحل |
|---------|------------|
| `OPENROUTER_API_KEY is not set` | اطلب من المستخدم يضبطه. PowerShell: ‏`$env:OPENROUTER_API_KEY = "sk-or-..."` / bash: ‏`export OPENROUTER_API_KEY="sk-or-..."` |
| `uv: command not found` أو غير معروف | ماك ولينكس: <code>curl -LsSf https://astral.sh/uv/install.sh &#124; sh</code>. ويندوز: <code>powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 &#124; iex"</code>. بعدها أعد تشغيل الطرفية. |
| `AuthenticationError` / HTTP 401 | المفتاح غير صالح أو ما فيه رصيد. تأكد منه في <https://openrouter.ai/settings/keys>. |

للأخطاء المؤقتة (HTTP 429 أو انتهاء مهلة الشبكة)، أعد المحاولة مرة وحدة بعد 30 ثانية. لا تعيد نفس الخطأ أكثر من مرتين؛ بدال كذا وضّح المشكلة للمستخدم.
