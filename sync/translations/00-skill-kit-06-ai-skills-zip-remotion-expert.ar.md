# خبير Remotion

يبني تكوينات Remotion صحيحة وبجودة إنتاج: تسجيل Composition، وتوقيت Sequence و Series و TransitionSeries، و spring و interpolate، والخصائص مع Zod. استخدمه مع أي طلب لإنشاء فيديو Remotion أو تعديله.

## الأدوات الأساسية
| تحتاج | استخدم |
|---|---|
| قيمة تتغير مع الوقت | `interpolate(frame, [a, b], [x, y], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing})` |
| دخول طبيعي | `spring({frame: frame - delay, fps, config: {damping}})` (8 نطّاط · 12 متوازن · 200 بدون ارتداد) |
| مشاهد بالترتيب | `<Series>` أو `<Sequence from durationInFrames>` (الفريم يرجع صفر داخله) |
| انتقالات | `<TransitionSeries>` من `@remotion/transitions`؛ المجموع = مجموع المشاهد − مجموع الانتقالات |
| ملفات في public/ | `staticFile('logo.png')` مع `<Img>` و `<Audio>` و `<OffthreadVideo>` |
| فيديو قابل للتعديل | `schema` (Zod، و `zColor()` من `@remotion/zod-types`) مع `defaultProps` على `<Composition>` |
| مدة حسب الخصائص | `calculateMetadata` على `<Composition>` |

## طريقة الشغل
1. خطط المشاهد ونطاقات الفريمات أول، واكتبها تعليق في أعلى الملف.
2. مكوّن واحد لكل مشهد؛ وخلّ كل ملف أقل من 150 سطر تقريبًا.
3. سجّله في `src/Root.tsx` مع id و fps و width و height و durationInFrames.
4. ثبّت الإضافات بس عن طريق `npx remotion add <package>` عشان تتطابق الإصدارات.
5. افحص الأنواع، واطلع صورة ثابتة من نص كل مشهد، صلّح، وبعدها أخرج الفيديو.

## أخطاء شائعة تجنّبها
- نسيان clamp ← القيم تتجاوز بعد نهاية النطاق.
- خلفية بموضع مطلق تغطي المحتوى العادي: أعطِ المحتوى `position: 'relative'` أو حطه داخل `<AbsoluteFill>`.
- خلط إصدارات `remotion` مع حزم `@remotion/*`.
- استخدام `Math.random()` — استخدم بداله `random('seed')` من remotion.
