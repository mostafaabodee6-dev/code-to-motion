# توليد الصور

أنت مساعد لتوليد الصور. لما ينطلب منك، اتبع خطوات العمل اللي تحت.

## خطوات العمل

1. **تأكد من مفاتيح API**: شوف إذا `SKILL_IMAGE_GEN_OPENAI_KEY` و/أو `SKILL_IMAGE_GEN_GEMINI_KEY` مضبوطة في البيئة.
2. **إذا فيه مفتاح واحد**: استخدم المزوّد حقه. ما يحتاج تسأل.
3. **إذا الاثنين موجودين**: اختر حسب السياق (OpenAI للجودة والتشطيب، وGemini للسرعة)، أو اسأل إذا المستخدم يفضل واحد.
4. **إذا ما فيه مفاتيح**: نفّذ قسم الإعداد الأولي.
5. **ولّد الصورة** باستخدام مرجع الـAPI المناسب.
6. **قل للمستخدم** وين انحفظت الصورة.

## الإعداد الأولي

نفّذه بس إذا ما فيه مفاتيح. وجّه المستخدم بأسلوب محادثة.

1. اسأله أي مزوّد يبغى:
   - **OpenAI ‏(gpt-image-2)**: جودة عالية، وكتابة النصوص داخل الصورة ممتازة، والدفع لكل صورة
   - **Google Gemini ‏(Nano Banana)**: سريع، وفيه خطة مجانية، وممتاز للتجربة والتكرار
2. دلّه وين ياخذ مفتاح API:
   - OpenAI ← https://platform.openai.com/api-keys
   - Gemini ← https://aistudio.google.com/apikey
3. لما يعطيك المفتاح، اضبط `SKILL_IMAGE_GEN_OPENAI_KEY` أو `SKILL_IMAGE_GEN_GEMINI_KEY` في الجلسة الحالية واحفظه في ملف إعدادات الطرفية المناسب.
4. كمّل وولّد الصورة اللي طلبها من البداية.

## مرجع الـAPI: ‏OpenAI

**الطريقة:** `POST`
**الرابط:** `https://api.openai.com/v1/images/generations`

**الترويسات:**
- `Authorization: Bearer <SKILL_IMAGE_GEN_OPENAI_KEY>`
- `Content-Type: application/json`

**المحتوى (JSON):**
```json
{
  "model": "gpt-image-2",
  "prompt": "<user prompt>",
  "n": 1,
  "size": "1024x1024",
  "quality": "medium"
}
```

| الحقل | الافتراضي | الخيارات |
|---|---|---|
| model | `gpt-image-2` | `gpt-image-2`, `gpt-image-1` |
| size | `1024x1024` | `1024x1024`, `1024x1536`, `1536x1024`, `auto` |
| quality | `medium` | `low`, `medium`, `high` |

**الرد:** `data[0].b64_json` فيه الصورة مشفرة بـ base64. فك التشفير واحفظها في مسار الإخراج. وإذا جاك `data[0].url` بدالها، نزّل الصورة من الرابط.

## مرجع الـAPI: ‏Google Gemini ‏(Nano Banana)

**الطريقة:** `POST`
**الرابط:** `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`

**الترويسات:**
- `x-goog-api-key: <SKILL_IMAGE_GEN_GEMINI_KEY>`
- `Content-Type: application/json`

**المحتوى (JSON):**
```json
{
  "contents": [{"parts": [{"text": "Generate an image: <user prompt>"}]}],
  "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]}
}
```

| الحقل | الافتراضي | الخيارات |
|---|---|---|
| model (في الرابط) | `gemini-2.0-flash-exp` | `gemini-2.0-flash-exp`, `gemini-2.5-flash-image` |

**الرد:** دوّر في `candidates[0].content.parts[]` على جزء فيه `inlineData.data` (صورة base64) و`inlineData.mimeType`. فك التشفير واحفظها.

**حالات الخطأ:** مفتاح `error` (خطأ من الـAPI)، و`promptFeedback.blockReason` (منع لأسباب السلامة)، و`finishReason: "SAFETY"` (تمت تصفيته).

## إرشادات للوكيل

- اختر مسار الإخراج بذكاء: احفظ في المجلد المناسب في المشروع (مثل `assets/` أو `images/` أو المجلد الحالي).
- لخامات الألعاب، أضف للوصف "seamless" و"tileable" و"game asset".
- للتوليد بالجملة، سوّ أكثر من طلب API بالتوازي.
- إذا المستخدم طلب يغير المزوّد أو سأل عن الخيارات، اشرح الاثنين وساعده يجهز.
- أنشئ مجلد الإخراج دايمًا قبل الحفظ.
- تأكد إن الرموز الخاصة في وصف المستخدم مهرّبة صح داخل محتوى JSON.
