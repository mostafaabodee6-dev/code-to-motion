// Icon sets for the style picker (components/StylePicker.astro).
// Every icon is drawn five times, once per "family". The page shows only the family of the style the
// visitor picked (CSS in styles/global.css, section "Style icons"), and each style colours and strokes it its own way:
//   line  → Liquid Glass (rounded outlines, the original icons)
//   solid → Classic iOS (filled glyphs) and Clay (the same glyphs, puffy two-tone)
//   m3    → Material (Android) shapes: compass, ⋮, category, plug…
//   geo   → Minimal (hairline) and Neo-brutalism (yellow fill, black outline, hard shadow)
//   neon  → Neon (angular "circuit" lines with glowing gradient)
// A value that starts with "<" is raw SVG; otherwise it is the d of one <path>. No fill/stroke attributes:
// colour and stroke come from the style's CSS, so the same symbol can look different per style.

export const FAMILIES = ['line', 'solid', 'm3', 'geo', 'neon'] as const;
export type Family = (typeof FAMILIES)[number];

/** which icon family each style shows */
export const STYLE_FAMILY: Record<string, Family> = {
  glass: 'line', ios: 'solid', material: 'm3', minimal: 'geo', neon: 'neon', brutal: 'geo', clay: 'solid',
};

const dots3 = (r: number) => `<circle cx="5" cy="12" r="${r}"/><circle cx="12" cy="12" r="${r}"/><circle cx="19" cy="12" r="${r}"/>`;
const ring = (cx: number, cy: number, r: number) => `M${cx} ${cy - r}a${r} ${r} 0 1 0 0 ${2 * r} ${r} ${r} 0 0 0 0-${2 * r}z`;

const PALETTE_SOLID = `M12 2.5C6.8 2.5 2.5 6.5 2.5 11.8c0 5.1 4.2 9.7 9.3 9.7 1.4 0 2.2-1.2 1.6-2.4-.6-1.2.2-2.6 1.6-2.6h2.3c2.6 0 4.2-2 4.2-4.6C21.5 6.4 17.3 2.5 12 2.5z${ring(7.5, 11.3, 1.6)}${ring(10.5, 7.3, 1.6)}${ring(15.5, 7.7, 1.6)}`;
const PALETTE_LINE = '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r=".6"/><circle cx="10.5" cy="7" r=".6"/><circle cx="15" cy="7.5" r=".6"/>';
const PALETTE_M3 = '<path d="M12 3a9 9 0 0 0 0 18 1.5 1.5 0 0 0 1.1-2.5 1.5 1.5 0 0 1 1.1-2.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z"/><circle cx="6.8" cy="12" r=".5"/><circle cx="9.3" cy="7.6" r=".5"/><circle cx="14.7" cy="7.6" r=".5"/><circle cx="17.2" cy="12" r=".5"/>';
const PALETTE_GEO = '<circle cx="9" cy="9" r="5.5"/><path d="M12.5 12.5h8v8h-8z"/>';
const PRISM_NEON = '<path d="M11 4 19 18H3z"/><path d="M1.5 12.5H7M15 12.6 22.5 10M15.6 13.6l6.9.4M15 14.7l6.5 3.3"/>';

export const ICONS: Record<string, Record<Family, string>> = {
  home: {
    line: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    solid: 'M12 2.6 2.4 10.4c-.7.6-.3 1.8.6 1.8H4V20c0 .8.7 1.5 1.5 1.5h4V15h5v6.5h4c.8 0 1.5-.7 1.5-1.5v-7.8h1c.9 0 1.3-1.2.6-1.8z',
    m3: 'M4.5 20V10l7.5-5.8 7.5 5.8v10h-5.5v-6h-4v6z',
    geo: 'M3 10.5 12 3l9 7.5V21h-6.5v-6.5h-5V21H3z',
    neon: '<path d="M2.5 11.5 12 3.5l9.5 8"/><path d="M5.5 9.5v11h4.5v-5h4v5h4.5v-11"/><circle cx="2.5" cy="11.5" r=".7"/><circle cx="21.5" cy="11.5" r=".7"/>',
  },
  explore: {
    line: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.35-4.35',
    solid: `M10.5 2.5a8 8 0 0 1 6.32 12.9l4.64 4.64-1.42 1.42-4.64-4.64A8 8 0 1 1 10.5 2.5z${ring(10.5, 10.5, 5.5)}`,
    m3: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    geo: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.2 13.8 6 6-1.4 1.4-6-6z"/>',
    neon: '<path d="M10.5 3.5 16.5 7v7l-6 3.5-6-3.5V7z"/><path d="m16.2 16.2 4.3 4.3"/><circle cx="20.5" cy="20.5" r=".7"/>',
  },
  topics: {
    line: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    solid: '<rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/>',
    m3: '<path d="M12 3.5 7.5 11h9z"/><circle cx="7.5" cy="16.5" r="3.5"/><rect x="13.5" y="13" width="7" height="7" rx="1"/>',
    geo: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3z"/><path d="m17 13 4 4-4 4-4-4z"/>',
    neon: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><circle cx="17" cy="17" r="3"/>',
  },
  library: {
    line: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z',
    solid: 'M6.5 2.5h11A1.5 1.5 0 0 1 19 4v17.2c0 .6-.7 1-1.2.6L12 17.6l-5.8 4.2c-.5.4-1.2 0-1.2-.6V4a1.5 1.5 0 0 1 1.5-1.5z',
    m3: '<rect x="7.5" y="3" width="12.5" height="14" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h11"/><path d="M12 3v6.5l2-1.5 2 1.5V3"/>',
    geo: 'M5 2.5h14V22l-7-5-7 5z',
    neon: '<path d="M6 3h12v18l-6-4.2L6 21z"/><path d="M9.5 8h5"/>',
  },
  more: {
    line: dots3(0.6),
    solid: `M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20z${ring(7, 12, 1.4)}${ring(12, 12, 1.4)}${ring(17, 12, 1.4)}`,
    m3: '<circle cx="12" cy="5.5" r=".6"/><circle cx="12" cy="12" r=".6"/><circle cx="12" cy="18.5" r=".6"/>',
    geo: 'M3.5 10.5h3v3h-3zM10.5 10.5h3v3h-3zM17.5 10.5h3v3h-3z',
    neon: '<path d="M6 12h4M14 12h4"/><circle cx="4.5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19.5" cy="12" r="1.5"/>',
  },
  menu: {
    line: 'M4 7h16M4 12h16M4 17h16',
    solid: '<rect x="3" y="5.2" width="18" height="2.6" rx="1.3"/><rect x="3" y="10.7" width="18" height="2.6" rx="1.3"/><rect x="3" y="16.2" width="18" height="2.6" rx="1.3"/>',
    m3: 'M3 6h18M3 12h18M3 18h18',
    geo: 'M3 6h18M3 12h18M3 18h18',
    neon: '<path d="M4 6h16M4 12h11M4 18h16"/><circle cx="18.5" cy="12" r=".7"/>',
  },
  palette: { line: PALETTE_LINE, solid: PALETTE_SOLID, m3: PALETTE_M3, geo: PALETTE_GEO, neon: PRISM_NEON },
  chevron: {
    line: 'm9 6 6 6-6 6',
    solid: 'M8.3 4.9a1.2 1.2 0 0 1 1.7 0l6.2 6.2a1.3 1.3 0 0 1 0 1.8L10 19.1a1.2 1.2 0 0 1-1.7-1.7l5.4-5.4-5.4-5.4a1.2 1.2 0 0 1 0-1.7z',
    m3: 'M9.5 6.5 15 12l-5.5 5.5',
    geo: 'M8 5.5 9.5 4l8 8-8 8L8 18.5 14.5 12z',
    neon: '<path d="m8.5 5.5 6.5 6.5-6.5 6.5"/><circle cx="15" cy="12" r=".7"/>',
  },
  link: {
    line: 'M9 7H7a5 5 0 0 0 0 10h2m6-10h2a5 5 0 0 1 0 10h-2M8 12h8',
    solid: 'M7 6.5h3v2.4H7a3.1 3.1 0 0 0 0 6.2h3v2.4H7a5.5 5.5 0 0 1 0-11zm7 0h3a5.5 5.5 0 0 1 0 11h-3v-2.4h3a3.1 3.1 0 0 0 0-6.2h-3zM8 10.8h8v2.4H8z',
    m3: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
    geo: '<path d="M2.5 8.5h8v7h-8zM13.5 8.5h8v7h-8z"/><path d="M10.5 12h3"/>',
    neon: '<path d="M3 12h5l2-3h4l2 3h5"/><path d="M10 15h4"/><circle cx="3" cy="12" r=".7"/><circle cx="21" cy="12" r=".7"/>',
  },
  spark: {
    line: 'M12 3v3m0 12v3M3 12h3m12 0h3M6 6l2 2m8 8 2 2M6 18l2-2m8-8 2-2',
    solid: 'M12 2c.4 0 .7.3.8.7l1.2 4.6a3 3 0 0 0 2.1 2.1l4.6 1.2c.4.1.7.4.7.8s-.3.7-.7.8l-4.6 1.2a3 3 0 0 0-2.1 2.1l-1.2 4.6c-.1.4-.4.7-.8.7s-.7-.3-.8-.7l-1.2-4.6a3 3 0 0 0-2.1-2.1l-4.6-1.2c-.4-.1-.7-.4-.7-.8s.3-.7.7-.8l4.6-1.2a3 3 0 0 0 2.1-2.1l1.2-4.6c.1-.4.4-.7.8-.7z',
    m3: '<path d="m10 4 1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8z"/><path d="m18 2.5.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    geo: 'M12 2 14.2 9.8 22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z',
    neon: 'M13 2 4.5 13.5H11L10 22l8.5-11.5H12z',
  },
  list: {
    line: 'M5 7h14M5 12h14M5 17h9',
    solid: '<circle cx="4.5" cy="6.5" r="1.8"/><circle cx="4.5" cy="12" r="1.8"/><circle cx="4.5" cy="17.5" r="1.8"/><rect x="8.5" y="5.3" width="12" height="2.4" rx="1.2"/><rect x="8.5" y="10.8" width="12" height="2.4" rx="1.2"/><rect x="8.5" y="16.3" width="8" height="2.4" rx="1.2"/>',
    m3: '<path d="m3 6.5 1.5 1.5L7 5.5M3 13.5 4.5 15 7 12.5"/><path d="M11 7h10M11 14h10M3 20h18"/>',
    geo: '<path d="M3 5.5h3v3H3zM3 10.5h3v3H3zM3 15.5h3v3H3z"/><path d="M9 7h12M9 12h12M9 17h8"/>',
    neon: '<path d="M8 6h12M8 12h12M8 18h8"/><circle cx="4" cy="6" r=".7"/><circle cx="4" cy="12" r=".7"/><circle cx="4" cy="18" r=".7"/>',
  },
  designer: { line: PALETTE_LINE, solid: PALETTE_SOLID, m3: '<path d="M20 4 11 13"/><path d="M7.5 14a3 3 0 0 0-3 3c0 1.5-1 2.5-2 3 1 .7 2.5 1 4 1a4 4 0 0 0 4-4 3 3 0 0 0-3-3z"/>', geo: PALETTE_GEO, neon: PRISM_NEON },
  video: {
    line: '<rect x="3" y="5" width="13" height="14" rx="2.5"/><path d="m16 10 5-3v10l-5-3z"/>',
    solid: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M17.5 9.6 21 7.4c.5-.3 1 .1 1 .6v8c0 .5-.5.9-1 .6l-3.5-2.2z"/>',
    m3: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M7 5l2 4M12 5l2 4M17 5l2 4"/>',
    geo: '<path d="M2.5 5.5h13v13h-13z"/><path d="m15.5 12 6-4.5v9z"/>',
    neon: '<path d="M3 5h12v14H3z"/><path d="m15 10 6-3.5v11L15 14"/><path d="m7.5 9.5 4 2.5-4 2.5z"/>',
  },
  pen: {
    line: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    solid: 'M16.2 3.3a2 2 0 0 1 2.8 0l1.7 1.7a2 2 0 0 1 0 2.8L9 19.5l-5.2 1.4c-.4.1-.8-.3-.7-.7L4.5 15z',
    m3: '<path d="M4 6h9M8.5 4v2M11 6c-1 4-3.5 7-7 9M6 9.5c1.3 2 3 3.5 5 4.5"/><path d="m13 20 4-10 4 10M14.5 16.5h5"/>',
    geo: '<path d="M4 20v-4.5L15.5 4 20 8.5 8.5 20z"/><path d="m13 6.5 4.5 4.5"/>',
    neon: '<path d="M4 20 5 15 16 4l4 4L9 19z"/><path d="m14 6 4 4"/><circle cx="4" cy="20" r=".7"/>',
  },
  code: {
    line: 'm8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14',
    solid: 'M8.2 6.6a1.2 1.2 0 0 1 0 1.7L4.5 12l3.7 3.7a1.2 1.2 0 0 1-1.7 1.7L2 12.8a1.2 1.2 0 0 1 0-1.6l4.5-4.6a1.2 1.2 0 0 1 1.7 0zm7.6 0a1.2 1.2 0 0 1 1.7 0l4.5 4.6c.4.4.4 1.2 0 1.6l-4.5 4.6a1.2 1.2 0 0 1-1.7-1.7l3.7-3.7-3.7-3.7a1.2 1.2 0 0 1 0-1.7zM13.9 4a1.2 1.2 0 0 1 .9 1.4l-3.3 14a1.2 1.2 0 0 1-2.3-.6l3.3-14A1.2 1.2 0 0 1 13.9 4z',
    m3: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5',
    geo: 'M8.5 6 2.5 12l6 6M15.5 6l6 6-6 6M14 4l-4 16',
    neon: '<path d="M3 4h18v16H3z"/><path d="m7 9 3 3-3 3M12 15h5"/>',
  },
};

export const ICON_NAMES = Object.keys(ICONS);

/** inner SVG markup of one icon in one family */
export function iconMarkup(name: string, family: Family): string {
  const v = ICONS[name]?.[family] || '';
  return v.startsWith('<') ? v : `<path d="${v}"/>`;
}
