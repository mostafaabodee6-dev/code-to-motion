import { useEffect, useMemo, useRef, useState } from 'react';
import { getIndex, getMeta, search, isAr, L, TYPE_LABEL, REVIEW_LABEL, itemUrl, toggleFav, lib, type Entry, type Meta } from '../lib/hub';

type Preset = { type?: string; category?: string; original?: boolean; types?: string[] };
const PAGE = 48;

export function TypeMark({ t }: { t: string }) {
  const code: Record<string, string> = { skill: 'SK', prompt: 'PR', agent: 'AG', mcp: 'MC', command: 'CM', plugin: 'PL', hook: 'HK', setting: 'ST', instruction: 'IN', workflow: 'WF', tool: 'TL', mod: 'MD', loop: 'LP', template: 'TP' };
  return <span className={`hub-mark hub-mark-${t}`} aria-hidden="true">{code[t] || '··'}</span>;
}

export function Card({ e, meta, ar }: { e: Entry; meta: Meta | null; ar: boolean }) {
  const [fav, setFav] = useState(false);
  useEffect(() => { setFav(!!lib().fav[e.id]); }, [e.id]);
  const cat = meta?.categories.find((c) => c.id === e.c);
  const href = e.u && e.u.startsWith('/') ? e.u : itemUrl(e.id, e.h);
  return (
    <article className="hub-card">
      <div className="hub-card-top">
        <TypeMark t={e.t || 'skill'} />
        <span className="hub-card-type">{L(TYPE_LABEL[e.t || 'skill'], ar)}</span>
        {e.o ? <span className="hub-badge hub-badge-orig">{ar ? 'من Skilo' : 'Skilo Original'}</span>
          : e.r === 'official' ? <span className="hub-badge hub-badge-off">{L(REVIEW_LABEL.official, ar)}</span>
          : e.r === 'requires-caution' ? <span className="hub-badge hub-badge-warn">{L(REVIEW_LABEL['requires-caution'], ar)}</span> : null}
        <button type="button" className={`hub-fav${fav ? ' is-on' : ''}`} aria-pressed={fav}
          aria-label={fav ? (ar ? 'إزالة من مكتبتي' : 'Remove from My Library') : (ar ? 'حفظ في مكتبتي' : 'Save to My Library')}
          onClick={() => setFav(toggleFav({ id: e.id, n: e.n, t: e.t || 'skill', h: e.h }))}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <a href={href} className="hub-card-title" dir="auto">{e.n}</a>
      <p className="hub-card-desc" dir="auto">{e.d || (ar ? 'بدون وصف من المصدر.' : 'No description from the source.')}</p>
      <div className="hub-card-foot">
        {cat ? <span>{ar ? cat.ar : cat.en}</span> : <span className="hub-muted">{ar ? 'بدون تصنيف' : 'Uncategorized'}</span>}
        <span className="hub-dot" aria-hidden="true" />
        <span className="hub-muted">{e.l}</span>
        {!e.f && !e.u ? <><span className="hub-dot" aria-hidden="true" /><span className="hub-muted">{ar ? 'رابط للمصدر' : 'Link to source'}</span></> : null}
      </div>
    </article>
  );
}

export default function HubExplorer({ preset = {}, showTypes = true }: { preset?: Preset; showTypes?: boolean }) {
  const [ar, setAr] = useState(true);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState(preset.type || '');
  const [cat, setCat] = useState(preset.category || '');
  const [tool, setTool] = useState('');
  const [src, setSrc] = useState('');
  const [rev, setRev] = useState(preset.original ? 'skilo-original' : '');
  const [full, setFull] = useState(false);
  const [n, setN] = useState(PAGE);
  const [sources, setSources] = useState<{ id: string; name: string }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAr(isAr());
    const p = new URLSearchParams(location.search);
    if (p.get('q')) setQ(p.get('q')!);
    if (p.get('type') && !preset.type) setType(p.get('type')!);
    if (p.get('cat') && !preset.category) setCat(p.get('cat')!);
    if (p.get('tool')) setTool(p.get('tool')!);
    if (p.get('src')) setSrc(p.get('src')!);
    getMeta().then(setMeta).catch((e) => setErr(String(e)));
    getIndex(preset.types).then(setAll).catch((e) => setErr(String(e)));
    fetch('/hub/sources.json').then((r) => r.json()).then((s) => setSources(s.filter((x: any) => x.indexed).map((x: any) => ({ id: x.id, name: x.name })))).catch(() => {});
  }, []);

  // keep the URL shareable
  useEffect(() => {
    if (!all) return;
    const p = new URLSearchParams();
    if (q) p.set('q', q); if (type && !preset.type) p.set('type', type); if (cat && !preset.category) p.set('cat', cat);
    if (tool) p.set('tool', tool); if (src) p.set('src', src);
    const s = p.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
    setN(PAGE);
  }, [q, type, cat, tool, src, rev, full]);

  const results = useMemo(() => {
    if (!all) return [];
    const pool = all.filter((e) => (!type || e.t === type) && (!cat || e.c === cat || (cat === 'none' && !e.c)) && (!tool || e.x.includes(tool))
      && (!src || e.s === src) && (!rev || e.r === rev) && (!full || e.f));
    return q.trim() ? search(pool, q, 100000) : pool;
  }, [all, q, type, cat, tool, src, rev, full]);

  const typeCounts = useMemo(() => {
    const c: Record<string, number> = {};
    (all || []).forEach((e) => { c[e.t!] = (c[e.t!] || 0) + 1; });
    return c;
  }, [all]);

  if (err) return <p className="hub-empty" role="alert">{ar ? 'تعذر تحميل البيانات. حدّث الصفحة.' : 'Could not load the data. Refresh the page.'}</p>;
  const reset = () => { setQ(''); if (!preset.type) setType(''); if (!preset.category) setCat(''); setTool(''); setSrc(''); setRev(preset.original ? 'skilo-original' : ''); setFull(false); };

  return (
    <div className="hub-explorer" data-no-i18n>
      <div className="hub-searchbar">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} type="search" dir="auto"
          placeholder={ar ? 'ابحث بالعربي أو الإنجليزي: فيديو، تصميم، PDF، react…' : 'Search in English or Arabic: video, design, PDF, react…'}
          aria-label={ar ? 'بحث' : 'Search'} />
        <span className="hub-count" aria-live="polite">{all ? results.length.toLocaleString(ar ? 'ar-EG' : 'en') : '…'}</span>
      </div>

      {showTypes && (
        <div className="hub-chips" role="group" aria-label={ar ? 'النوع' : 'Type'}>
          <button type="button" className={!type ? 'is-on' : ''} onClick={() => setType('')}>{ar ? 'الكل' : 'All'}</button>
          {Object.keys(TYPE_LABEL).filter((t) => typeCounts[t]).map((t) => (
            <button type="button" key={t} className={type === t ? 'is-on' : ''} onClick={() => setType(type === t ? '' : t)}>
              {L(TYPE_LABEL[t], ar)} <small>{typeCounts[t]}</small>
            </button>
          ))}
        </div>
      )}

      <div className="hub-filters">
        {!preset.category && (
          <label><span>{ar ? 'التصنيف' : 'Category'}</span>
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">{ar ? 'كل التصنيفات' : 'All categories'}</option>
              {meta?.categories.map((c) => <option key={c.id} value={c.id}>{ar ? c.ar : c.en}</option>)}
              <option value="none">{ar ? 'بدون تصنيف (قيد المراجعة)' : 'Uncategorized (in review)'}</option>
            </select>
          </label>
        )}
        <label><span>{ar ? 'يشتغل مع' : 'Works with'}</span>
          <select value={tool} onChange={(e) => setTool(e.target.value)}>
            <option value="">{ar ? 'أي أداة' : 'Any tool'}</option>
            {meta?.tools.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label><span>{ar ? 'المصدر' : 'Source'}</span>
          <select value={src} onChange={(e) => setSrc(e.target.value)}>
            <option value="">{ar ? 'كل المصادر' : 'All sources'}</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label><span>{ar ? 'الحالة' : 'Status'}</span>
          <select value={rev} onChange={(e) => setRev(e.target.value)}>
            <option value="">{ar ? 'الكل' : 'All'}</option>
            {Object.keys(REVIEW_LABEL).map((r) => <option key={r} value={r}>{L(REVIEW_LABEL[r], ar)}</option>)}
          </select>
        </label>
        <label className="hub-check"><input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} /><span>{ar ? 'المحتوى متاح هنا' : 'Content shown here'}</span></label>
        <button type="button" className="hub-reset" onClick={reset}>{ar ? 'مسح الفلاتر' : 'Clear filters'}</button>
      </div>
      {tool && <p className="hub-note">{ar ? 'يظهر فقط ما حالته «دعم أصلي» أو «متوافق» مع هذه الأداة حسب الوثائق الرسمية.' : 'Only items marked Native support or Compatible for this tool, based on official docs.'} <a href="/docs/#compatibility">{ar ? 'كيف نحدد التوافق' : 'How compatibility is decided'}</a></p>}

      {!all ? (
        <div className="hub-grid" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="hub-card hub-skel" />)}</div>
      ) : results.length === 0 ? (
        <div className="hub-empty">
          <p>{ar ? 'ما لقينا نتائج.' : 'No results.'}</p>
          <button type="button" className="hub-reset" onClick={reset}>{ar ? 'مسح الفلاتر' : 'Clear filters'}</button>
        </div>
      ) : (
        <>
          <div className="hub-grid">{results.slice(0, n).map((e) => <Card key={e.id} e={e} meta={meta} ar={ar} />)}</div>
          {n < results.length && (
            <button type="button" className="hub-more" onClick={() => setN(n + PAGE)}>
              {ar ? `عرض المزيد (${results.length - n} متبقي)` : `Show more (${results.length - n} left)`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
