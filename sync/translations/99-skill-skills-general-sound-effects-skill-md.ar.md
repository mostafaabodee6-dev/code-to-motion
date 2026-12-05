# مؤثرات صوتية من ElevenLabs

ولّد مؤثرات صوتية من وصف نصي، مع دعم التكرار المتصل (loop)، والتحكم بالمدة، ومدى الالتزام بالوصف.

> **الإعداد قبل ما تكتب أي كود:** إذا `ELEVENLABS_API_KEY` مو مضبوط لهذا المشروع، شغّل أول `npx -y @elevenlabs/cli@latest onboard init` من مجلد التطبيق واتبع اللي يطبعه: يسجّل دخول المستخدم ويحفظ مفتاح للمشروع، فما أحد ينسخ المفتاح بيده. وإلا شوف [دليل التثبيت](references/installation.md). في JavaScript استخدم حزم `@elevenlabs/*` بس.

## بداية سريعة

### Python

```python
from elevenlabs import ElevenLabs

client = ElevenLabs()

audio = client.text_to_sound_effects.convert(
    text="Thunder rumbling in the distance with light rain",
    model_id="eleven_text_to_sound_v3",
)

with open("thunder.mp3", "wb") as f:
    for chunk in audio:
        f.write(chunk)
```

### JavaScript

```javascript
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createWriteStream } from "fs";

const client = new ElevenLabsClient();
const audio = await client.textToSoundEffects.convert({
  text: "Thunder rumbling in the distance with light rain",
  modelId: "eleven_text_to_sound_v3",
});
audio.pipe(createWriteStream("thunder.mp3"));
```

### سطر الأوامر

```bash
elevenlabs text-to-sound-effects convert \
  --text "Thunder rumbling in the distance with light rain" \
  --model-id eleven_text_to_sound_v3 \
  --output thunder.mp3
```

## المعاملات

| المعامل | النوع | الافتراضي | الوصف |
|-----------|------|---------|-------------|
| `text` | نص (مطلوب) | — | وصف المؤثر الصوتي المطلوب |
| `model_id` | نص | `eleven_text_to_sound_v2` | النموذج المستخدم. حدّد `eleven_text_to_sound_v3` ‏(SFX v3) صراحةً: يلتزم أكثر بالأوصاف المركبة، ويتعامل أحسن مع الموسيقى والأصوات البشرية، وصوته أطبع |
| `duration_seconds` | رقم \| null | null (تلقائي) | المدة من 0.5 إلى 30 ثانية؛ تنحسب تلقائيًا إذا null |
| `prompt_influence` | رقم \| null | 0.3 | قد إيش يلتزم بالوصف (0 إلى 1) |
| `loop` | منطقي | false | يولّد صوت يتكرر بدون فواصل |

## أمثلة بالمعاملات

```python
# Looping ambient sound, 10 seconds
audio = client.text_to_sound_effects.convert(
    text="Gentle forest ambiance with birds chirping",
    model_id="eleven_text_to_sound_v3",
    duration_seconds=10.0,
    prompt_influence=0.5,
    loop=True,
)

# Short UI sound, high prompt adherence
audio = client.text_to_sound_effects.convert(
    text="Soft notification chime",
    model_id="eleven_text_to_sound_v3",
    duration_seconds=1.0,
    prompt_influence=0.8,
)
```

## صيغ المخرجات

مرّر `--output-format` (في سطر الأوامر) أو `output_format` كمعامل في الـSDK:

| الصيغة | الوصف |
|--------|-------------|
| `mp3_44100_128` | MP3 بتردد 44.1kHz و128kbps (الافتراضي) |
| `pcm_44100` | خام بدون ضغط بجودة CD |
| `opus_48000_128` | Opus بتردد 48kHz و128kbps، ضغط فعّال |
| `ulaw_8000` | μ-law بتردد 8kHz، للاتصالات الهاتفية |

القائمة كاملة: `mp3_22050_32`, `mp3_24000_48`, `mp3_44100_32`, `mp3_44100_64`, `mp3_44100_96`, `mp3_44100_128`, `mp3_44100_192`, `pcm_8000`, `pcm_16000`, `pcm_22050`, `pcm_24000`, `pcm_32000`, `pcm_44100`, `pcm_48000`, `wav_8000`, `wav_16000`, `wav_22050`, `wav_24000`, `wav_32000`, `wav_44100`, `wav_48000`, `ulaw_8000`, `alaw_8000`, `opus_48000_32`, `opus_48000_64`, `opus_48000_96`, `opus_48000_128`, `opus_48000_192`.

## نصايح للوصف

- كن محدد: "Heavy rain on a tin roof" أحسن من "Rain"
- اجمع عناصر: "Footsteps on gravel with distant traffic"
- حدد الأسلوب: "Cinematic braam, horror" أو "8-bit retro jump sound"
- اذكر الجو أو السياق: "Eerie wind howling through an abandoned building"

(ملاحظة من Skilo: خلّ الأوصاف بالإنجليزي مثل الأمثلة فوق.)

## التعامل مع الأخطاء

```python
try:
    audio = client.text_to_sound_effects.convert(text="Explosion")
except Exception as e:
    print(f"API error: {e}")
```

أخطاء شائعة:
- **401**: مفتاح API غير صالح
- **422**: معاملات غير صالحة (تأكد من نطاق المدة ونطاق prompt_influence)
- **429**: تجاوزت حد الطلبات

## المراجع

- [دليل التثبيت](references/installation.md)
