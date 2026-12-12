import { useEffect, useRef, useState } from 'react';
import { getPublicStats, type PublicStats } from '../lib/ctm-supabase';

// Home hero numbers. Catalog numbers come from the build (real data); page views come live from Supabase.
// Each box counts up once on load (skipped with reduced motion). Downloads, likes and visitors only show
// once they are big enough to mean something (SHOW_FROM), never inflated or relabelled.
type Fixed = { items: number; sources: number; scanned: number; arabic: number; tools: number };
const SHOW_FROM = 1000;

function CountUp({ value }: { value: number | null }) {
  const [shown, setShown] = useState<number | null>(value);
  const done = useRef(false);
  useEffect(() => {
    if (value == null || done.current) { setShown(value); return; }
    done.current = true;
    // small numbers (tools, sources) show as they are: counting 8 → 9 only looks like a glitch
    if (value < 1000 || typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const t0 = performance.now(); const dur = 900;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(value * (0.85 + 0.15 * e)));   // count the last 15% only: never shows a misleading low number
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const text = shown == null ? '—' : shown.toLocaleString('en-US');
  const final = value == null ? '0000000' : value.toLocaleString('en-US');
  // reserve the final width so counting never moves the layout
  return <span className="skilo-stat-value font-ui-mono" style={{ minWidth: `${final.length}ch` }}>{text}</span>;
}

export default function SkiloStats({ fixed }: { fixed: Fixed }) {
  const [s, setS] = useState<PublicStats | null>(null);
  useEffect(() => { getPublicStats().then(setS); }, []);
  const boxes: Array<{ k: string; en: string; ar: string; v: number | null; href?: string }> = [
    { k: 'views', en: 'Site page views', ar: 'مشاهدات الموقع', v: s ? s.views ?? 0 : null },
    { k: 'items', en: 'Skills, prompts, agents and MCP', ar: 'سكل وبرومبت وإيجنت و MCP', v: fixed.items, href: '/explore/' },
    { k: 'sources', en: 'Open sources', ar: 'مصدر مفتوح', v: fixed.sources, href: '/sources/' },
    { k: 'scanned', en: 'Files security-scanned', ar: 'ملف مفحوص أمنيًا', v: fixed.scanned, href: '/docs/security-scan/' },
    { k: 'arabic', en: 'With an Arabic description', ar: 'بوصف عربي', v: fixed.arabic, href: '/arabic/' },
    { k: 'tools', en: 'AI tools supported', ar: 'أداة ذكاء اصطناعي مدعومة', v: fixed.tools },
  ];
  if (s && (s.visitors ?? 0) >= SHOW_FROM) boxes.splice(1, 0, { k: 'visitors', en: 'Visitors', ar: 'زائر', v: s.visitors });
  if (s && (s.downloads ?? 0) >= SHOW_FROM) boxes.push({ k: 'downloads', en: 'Downloads', ar: 'تحميل', v: s.downloads });
  return (
    <div className="skilo-stats" aria-live="polite">
      {boxes.map((b) => {
        const inner = (<><CountUp value={b.v} /><span className="skilo-stat-label"><span className="ctm-en">{b.en}</span><span className="ctm-ar">{b.ar}</span></span></>);
        return b.href
          ? <a key={b.k} href={b.href} className={`skilo-stat skilo-stat-${b.k}`}>{inner}</a>
          : <div key={b.k} className={`skilo-stat skilo-stat-${b.k}`}>{inner}</div>;
      })}
    </div>
  );
}
