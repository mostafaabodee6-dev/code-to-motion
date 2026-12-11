// The looks a visitor can pick (components/StylePicker.astro). CSS for each: html[data-style="<id>"] in styles/global.css.
export const STYLES = [
  { id: 'glass', en: 'Liquid Glass', ar: 'الزجاج (آيفون الجديد)', den: 'Translucent glass, iOS 26', dar: 'زجاج شفاف مثل iOS 26' },
  { id: 'ios', en: 'Classic iOS', ar: 'آيفون الكلاسيكي', den: 'Solid grouped lists', dar: 'قوائم مجمّعة بدون زجاج' },
  { id: 'material', en: 'Material (Android)', ar: 'أندرويد (Material)', den: "Google's Material 3", dar: 'تصميم Material 3 من قوقل' },
  { id: 'minimal', en: 'Minimal', ar: 'بسيط', den: 'Black and white, no colour', dar: 'أبيض وأسود بدون ألوان' },
  { id: 'neon', en: 'Neon', ar: 'نيون', den: 'Dark with glowing pink and purple', dar: 'داكن مع وردي وبنفسجي مضيء' },
  { id: 'brutal', en: 'Neo-brutalism', ar: 'جريء (Brutalism)', den: 'Thick black borders, hard shadows', dar: 'إطارات سوداء عريضة وظلال حادة' },
  { id: 'clay', en: 'Clay', ar: 'صلصال (Clay)', den: 'Soft, puffy, pastel', dar: 'ناعم ومنفوخ بألوان باستيل' },
] as const;
export const STYLE_IDS: string[] = STYLES.map((s) => s.id);
