import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { getIndexProgressive, getMeta, search, defaultOrder, isAr, L, TYPE_LABEL, REVIEW_LABEL, entryUrl, toggleFav, lib, saveLib, setPreferredTool, type Entry, type Meta } from '../lib/hub';
import ToolLogo from './ToolLogo';

type Preset = { type?: string; category?: string; original?: boolean; types?: string[]; src?: string; arabic?: boolean };
const PAGE = 48;
// Status filter: how the item came in, and what Skilo knows about it.
const STATUS: Record<string, [string, string]> = {
  official: ['Official sources', 'مصادر رسمية'], community: ['Community sources', 'مصادر مجتمعية'], 'skilo-original': ['Skilo Originals', 'من Skilo'],
  reviewed: ['Reviewed by Skilo', 'راجعه Skilo'], unreviewed: ['Not reviewed yet', 'لم يُراجع بعد'], deprecated: ['Deprecated at the source', 'متوقف في المصدر'],
  'requires-caution': ['Requires caution', 'يحتاج حذر'],
};
const statusOk = (e: Entry, r: string) => !r || (r === 'reviewed' ? !!e.v : r === 'unreviewed' ? !e.v : r === 'deprecated' ? !!e.z : e.r === r);

/** Step one on the type pages: pick the AI tool you use, then only what works with it is listed. */
export function ToolPicker({ meta, entries, ar, value, onPick, tools: initialTools }: { meta: Meta | null; entries: Entry[] | null; ar: boolean; value: string; onPick: (t: string) => void; tools?: { id: string; name: string }[] }) {
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    (entries || []).forEach((e) => e.x.forEach((t) => { c[t] = (c[t] || 0) + 1; }));
    return c;
  }, [entries]);
  // before the index arrives, list the tools known at build time (same layout, counts filled in later)
  const tools = entries ? (meta?.tools || initialTools || []).filter((t) => counts[t.id]) : (initialTools || meta?.tools || []);
  return (
    <section className="hub-toolpick" aria-labelledby="toolpick-h">
      <h2 id="toolpick-h">{ar ? 'أي أداة ذكاء اصطناعي تستخدم؟' : 'Which AI tool do you use?'}</h2>
      <p className="hub-muted">{ar ? 'نعرض لك اللي يشتغل معها فعلًا حسب وثائقها الرسمية، مع أوامر التثبيت الخاصة بها.' : 'You get what actually works with it, based on its official docs, with install steps for that tool.'}</p>
      <div className="hub-toolgrid" role="radiogroup" aria-label={ar ? 'الأداة' : 'Tool'}>
        {tools.map((t) => (
          <button type="button" role="radio" aria-checked={value === t.id} key={t.id} className={`hub-toolcard${value === t.id ? ' is-on' : ''}`} onClick={() => onPick(t.id)}>
            <ToolLogo id={t.id} name={t.name} size={22} />
            <span className="hub-toolcard-name">{t.name}</span>
            <small>{entries ? (counts[t.id] || 0).toLocaleString('en') : '…'}</small>
          </button>
        ))}
        <button type="button" role="radio" aria-checked={value === '*'} className={`hub-toolcard hub-toolcard-all${value === '*' ? ' is-on' : ''}`} onClick={() => onPick('*')}>
          <span className="hub-toolcard-name">{ar ? 'اعرض الكل' : 'Show everything'}</span>
          <small>{entries ? entries.length.toLocaleString('en') : '…'}</small>
        </button>
      </div>
    </section>
  );
}

export function TypeMark({ t }: { t: string }) {
  const code: Record<string, string> = { skill: 'SK', prompt: 'PR', agent: 'AG', mcp: 'MC', command: 'CM', plugin: 'PL', hook: 'HK', setting: 'ST', instruction: 'IN', workflow: 'WF', tool: 'TL', mod: 'MD', loop: 'LP', template: 'TP', example: 'EX', tutorial: 'TU', power: 'PW' };
  return <span className={`hub-mark hub-mark-${t}`} aria-hidden="true">{code[t] || '··'}</span>;
}

export function Card({ e, meta, ar }: { e: Entry; meta: Meta | null; ar: boolean }) {
  const [fav, setFav] = useState(false);
  const [fb, setFb] = useState<[number, number] | null>(null);
  useEffect(() => { setFav(!!lib().fav[e.id]); import('../lib/feedback-counts').then((m) => m.feedbackCounts()).then((c) => setFb(c[e.id] || null)).catch(() => {}); }, [e.id]);
  const cat = meta?.categories.find((c) => c.id === e.c);
  const href = entryUrl(e);
  return (
    <article className="hub-card">
      <div className="hub-card-top">
        <TypeMark t={e.t || 'skill'} />
        <span className="hub-card-type">{L(TYPE_LABEL[e.t || 'skill'], ar)}</span>
        {e.o ? <span className="hub-badge hub-badge-orig">{ar ? 'من Skilo' : 'Skilo Original'}</span>
          : e.r === 'official' ? <span className="hub-badge hub-badge-off">{L(REVIEW_LABEL.official, ar)}</span>
          : e.r === 'requires-caution' ? <span className="hub-badge hub-badge-warn">{L(REVIEW_LABEL['requires-caution'], ar)}</span> : null}
        {e.z ? <span className="hub-badge hub-badge-warn">{ar ? 'متوقف' : 'Deprecated'}</span> : null}
        <button type="button" className={`hub-fav${fav ? ' is-on' : ''}`} aria-pressed={fav}
          aria-label={fav ? (ar ? 'إزالة من مكتبتي' : 'Remove from My Library') : (ar ? 'حفظ في مكتبتي' : 'Save to My Library')}
          onClick={() => setFav(toggleFav({ id: e.id, n: e.n, t: e.t || 'skill', h: e.h }))}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <a href={href} className="hub-card-title" dir="auto">{e.n}</a>
      <p className="hub-card-desc" dir="auto">{(ar && e.a) || e.d || (ar ? 'بدون وصف من المصدر.' : 'No description from the source.')}</p>
      <div className="hub-card-foot">
        {cat ? <span>{ar ? cat.ar : cat.en}</span> : <span className="hub-muted">{ar ? 'بدون تصنيف' : 'Uncategorized'}</span>}
        <span className="hub-dot" aria-hidden="true" />
        <span className="hub-muted">{e.l}</span>
        {!e.f && !e.u ? <><span className="hub-dot" aria-hidden="true" /><span className="hub-muted">{ar ? 'رابط للمصدر' : 'Link to source'}</span></> : null}
        {e.f && e.t === 'skill' ? <span className="hub-file font-ui-mono" dir="ltr">SKILL.md</span> : null}
        {fb && fb[0] + fb[1] > 0 ? <span className="hub-works" title={ar ? 'تقييمات المستخدمين المسجلين' : 'Ratings from signed-in users'}>✓ {fb[0]}{fb[1] ? ` · ✗ ${fb[1]}` : ''}<span className="sr-only">{ar ? ' اشتغل معهم / ما اشتغل' : ' worked / did not work'}</span></span> : null}
      </div>
    </article>
  );
}

export default function HubExplorer({ preset = {}, showTypes = true, toolFirst = false, tools, initialTypeCounts, initialEntries }: { preset?: Preset; showTypes?: boolean; toolFirst?: boolean; tools?: { id: string; name: string }[]; initialTypeCounts?: Record<string, number>; initialEntries?: Entry[] }) {
  const [ar, setAr] = useState(true);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [type, setType] = useState(preset.type || '');
  const [cat, setCat] = useState(preset.category || '');
  const [tool, setTool] = useState('');
  const [src, setSrc] = useState(preset.src || '');
  const [picked, setPicked] = useState(!toolFirst);
  const [loading, setLoading] = useState(true);
  const [partial, setPartial] = useState(0);
  // Explore ships its first page from the build, so cards are visible before the full index arrives
  const [partialList] = useState<Entry[] | null>(initialEntries || null);
  const [lic, setLic] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [rev, setRev] = useState(preset.original ? 'skilo-original' : '');
  const [full, setFull] = useState(false);
  const [weak, setWeak] = useState(false);
  const [lang, setLang] = useState('');
  const [sort, setSort] = useState('');
  const [moreTypes, setMoreTypes] = useState(false);
  const [sheet, setSheet] = useState(false);
  const missTimer = useRef<any>(null);
  const [n, setN] = useState(PAGE);
  const [sources, setSources] = useState<{ id: string; name: string }[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAr(isAr());
    const p = new URLSearchParams(location.search);
    if (p.get('q')) setQ(p.get('q')!);
    if (p.get('type') && !preset.type) setType(p.get('type')!);
    if (p.get('cat') && !preset.category) setCat(p.get('cat')!);
    if (p.get('tool')) { setTool(p.get('tool')!); setPicked(true); }
    else if (toolFirst) { const l = lib() as any; if (l.toolChosen && l.tool) { setTool(l.tool === '*' ? '' : l.tool); setPicked(true); } }
    if (p.get('src')) setSrc(p.get('src')!);
    if (p.get('status') && STATUS[p.get('status')!]) setRev(p.get('status')!);
    if (p.get('sort') === 'new' || p.get('sort') === 'updated') setSort(p.get('sort')!);
    if (p.get('lang') === 'ar' || p.get('lang') === 'en') setLang(p.get('lang')!);
    if (p.get('all') === '1') setWeak(true);
    getMeta().then(setMeta).catch((e) => setErr(String(e)));
    getIndexProgressive(preset.types, (list, done) => { if (done) setAll(list); else setPartial(list.length); setLoading(!done); }, p.get('type') || preset.type).catch((e) => setErr(String(e)));
    fetch('/hub/sources.json').then((r) => r.json()).then((s) => setSources(s.filter((x: any) => x.indexed).map((x: any) => ({ id: x.id, name: `${x.id} · ${x.name}` })))).catch(() => {});
  }, []);

  // the phone filter sheet: Escape closes it, and the page behind it does not scroll
  useEffect(() => {
    if (!sheet) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false); };
    document.addEventListener('keydown', k); document.documentElement.classList.add('hub-sheet-on');
    return () => { document.removeEventListener('keydown', k); document.documentElement.classList.remove('hub-sheet-on'); };
  }, [sheet]);

  // keep the URL shareable
  useEffect(() => {
    if (!all) return;
    const p = new URLSearchParams();
    if (q) p.set('q', q); if (type && !preset.type) p.set('type', type); if (cat && !preset.category) p.set('cat', cat);
    if (tool) p.set('tool', tool); if (src && !preset.src) p.set('src', src); if (rev && !preset.original) p.set('status', rev); if (sort) p.set('sort', sort); if (lang) p.set('lang', lang); if (weak) p.set('all', '1');
    const s = p.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
    setN(PAGE);
  }, [q, type, cat, tool, src, rev, full, sort, lang, weak]);

  // while the larger types still load, show what has arrived (same card sizes, so nothing jumps)
  const base = all || partialList;
  const deferredQuery = useDeferredValue(q);
  const results = useMemo(() => {
    if (!base) return [];
    const pool = base.filter((e) => (!type || e.t === type) && (!cat || e.c === cat || (cat === 'none' && !e.c)) && (!tool || e.x.includes(tool))
      && (!src || e.s === src) && statusOk(e, rev) && (!full || e.f) && (!lic || e.l === lic) && (!preset.arabic || e.g)
      && (weak || !e.w) && (!e.z || !!rev || weak || !!deferredQuery.trim()) && (!lang || (lang === 'ar' ? e.g : !e.g)));
    const hits = deferredQuery.trim() ? search(pool, deferredQuery, 100000) : pool;
    // newest first: stable sort keeps the relevance/rank order inside the same day
    if (sort === 'new') return [...hits].sort((a, b) => (b.fs || 0) - (a.fs || 0));
    if (sort === 'updated') return [...hits].sort((a, b) => (b.up || 0) - (a.up || 0));
    if (deferredQuery.trim() || src) return hits;
    // default browse order: best first, but take turns between sources so one publisher does not fill the page
    return defaultOrder(hits);
  }, [base, deferredQuery, type, cat, tool, src, rev, full, lic, sort, lang, weak]);
  // Never send raw search terms automatically; they may contain private data.
  async function shareMissingSearch() {
    const value = q.trim();
    if (value.length<2 || value.length>80) return;
    if (!window.confirm(ar ? 'إرسال كلمات البحث لهذه المرة إلى فريق Skilo؟ لا ترسل معلومات شخصية أو مفاتيح سرية.' : 'Send these search words to Skilo for this request? Do not share personal information or secrets.')) return;
    const { logSearchMiss } = await import('../lib/ctm-supabase');
    const sent = await logSearchMiss(value);
    setFeedbackSent(sent ? value : '');
    if (!sent) window.alert(ar?'تعذر إرسال الاقتراح، أو احتوى على بيانات خاصة.':'Suggestion could not be sent, or contained private data.');
  }
  const licenses = useMemo(() => {
    const c: Record<string, number> = {};
    (all || []).forEach((e) => { c[e.l] = (c[e.l] || 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25);
  }, [all]);

  const typeCounts = useMemo(() => {
    // before the index loads, show the build-time counts so the chip row does not grow (layout shift)
    if (!all && initialTypeCounts) return initialTypeCounts;
    const c: Record<string, number> = {};
    (all || []).forEach((e) => { c[e.t!] = (c[e.t!] || 0) + 1; });
    return c;
  }, [all]);

  if (err) return <p className="hub-empty" role="alert">{ar ? 'تعذر تحميل البيانات. حدّث الصفحة.' : 'Could not load the data. Refresh the page.'}</p>;
  const reset = () => { setLic(''); setQ(''); if (!preset.type) setType(''); if (!preset.category) setCat(''); setTool(''); if (!preset.src) setSrc(''); setRev(preset.original ? 'skilo-original' : ''); setFull(false); setWeak(false); setLang(''); };
  const pick = (t: string) => {
    setTool(t === '*' ? '' : t); setPicked(true);
    if (t !== '*') setPreferredTool(t);
    const l = lib() as any; l.toolChosen = true; if (t === '*') l.tool = l.tool || 'claude-code'; saveLib(l);
  };
  const toolName = meta?.tools.find((t) => t.id === tool)?.name;

  if (toolFirst && !picked) return (
    <div className="hub-explorer" data-no-i18n>
      <ToolPicker meta={meta} entries={all} ar={ar} value={tool || ''} onPick={pick} tools={tools} />
    </div>
  );

  return (
    <div className="hub-explorer" data-no-i18n>
      {toolFirst && (
        <div className="hub-toolbar">
          <span>{tool ? (ar ? 'تعرض المتوافق مع:' : 'Showing what works with:') : (ar ? 'تعرض كل العناصر' : 'Showing everything')}</span>
          {tool && <strong className="hub-toolchip"><ToolLogo id={tool} name={toolName || tool} />{toolName}</strong>}
          <button type="button" className="hub-btn hub-btn-soft" onClick={() => setPicked(false)}>{ar ? 'غيّر الأداة' : 'Change tool'}</button>
        </div>
      )}
      <div className="hub-searchbar">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} type="search" dir="auto"
          placeholder={ar ? 'ابحث بالعربي أو الإنجليزي: فيديو، تصميم، PDF، react…' : 'Search in English or Arabic: video, design, PDF, react…'}
          aria-label={ar ? 'بحث' : 'Search'} />
        <span className="hub-count" aria-live="polite">{all ? results.length.toLocaleString('en') : partial ? partial.toLocaleString('en') + '…' : '…'}</span>
      </div>

      {showTypes && (
        <div className="hub-chips" role="group" aria-label={ar ? 'النوع' : 'Type'}>
          <button type="button" className={!type ? 'is-on' : ''} onClick={() => setType('')}>{ar ? 'الكل' : 'All'}</button>
          {Object.keys(TYPE_LABEL).filter((t) => typeCounts[t]).sort((a, b) => typeCounts[b] - typeCounts[a])
            .filter((t, i) => moreTypes || i < 6 || t === type).map((t) => (
            <button type="button" key={t} className={type === t ? 'is-on' : ''} onClick={() => setType(type === t ? '' : t)}>
              {L(TYPE_LABEL[t], ar)} <small>{typeCounts[t]}</small>
            </button>
          ))}
          {Object.keys(TYPE_LABEL).filter((t) => typeCounts[t]).length > 6 && (
            <button type="button" className="hub-chip-more" aria-expanded={moreTypes} onClick={() => setMoreTypes(!moreTypes)}>
              {moreTypes ? (ar ? 'أقل' : 'Less') : (ar ? 'أنواع أكثر' : 'More types')}
            </button>
          )}
        </div>
      )}

      {(() => {
        const on = [cat && !preset.category, tool, sort, src && !preset.src, rev && !preset.original, lic, lang, weak, full].filter(Boolean).length;
        return (
          <button type="button" className="hub-filter-open" aria-expanded={sheet} aria-controls="hubFilterSheet" onClick={() => setSheet(true)}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            {ar ? 'فلترة' : 'Filter'}{on ? <span className="hub-filter-badge">{on}</span> : null}
          </button>
        );
      })()}
      {sheet && <div className="hub-sheet-backdrop" onClick={() => setSheet(false)} aria-hidden="true" />}
      <div className={`hub-filters${sheet ? ' is-open' : ''}`} id="hubFilterSheet" role={sheet ? 'dialog' : undefined} aria-modal={sheet || undefined} aria-label={ar ? 'الفلاتر' : 'Filters'}>
        <div className="hub-sheet-head">
          <span className="hub-sheet-grip" aria-hidden="true" />
          <strong>{ar ? 'فلترة' : 'Filter'}</strong>
          <button type="button" className="hub-sheet-done" onClick={() => setSheet(false)}>{ar ? `اعرض ${results.length.toLocaleString('en')} نتيجة` : `Show ${results.length.toLocaleString('en')} results`}</button>
        </div>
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
        <label><span>{ar ? 'الترتيب' : 'Sort'}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">{ar ? 'الأنسب' : 'Best match'}</option>
            <option value="new">{ar ? 'الأحدث إضافة' : 'Newest added'}</option>
            <option value="updated">{ar ? 'آخر تحديث' : 'Recently updated'}</option>
          </select>
        </label>
        <details className="hub-morefilters" open={!!(src && !preset.src) || !!rev && !preset.original || !!lic || !!lang || weak || full || undefined}>
        <summary>{ar ? 'فلاتر أكثر' : 'More filters'}</summary>
        <div className="hub-morefilters-body">
        {!preset.src && <label><span>{ar ? 'المصدر' : 'Source'}</span>
          <select value={src} onChange={(e) => setSrc(e.target.value)}>
            <option value="">{ar ? 'كل المصادر' : 'All sources'}</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>}
        <label><span>{ar ? 'الحالة' : 'Status'}</span>
          <select value={rev} onChange={(e) => setRev(e.target.value)}>
            <option value="">{ar ? 'الكل' : 'All'}</option>
            {Object.keys(STATUS).map((r) => <option key={r} value={r}>{L(STATUS[r], ar)}</option>)}
          </select>
        </label>
        <label><span>{ar ? 'الترخيص' : 'License'}</span>
          <select value={lic} onChange={(e) => setLic(e.target.value)}>
            <option value="">{ar ? 'كل التراخيص' : 'All licenses'}</option>
            {licenses.map(([l, n]) => <option key={l} value={l}>{l} ({n})</option>)}
          </select>
        </label>
        <label><span>{ar ? 'اللغة' : 'Language'}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="">{ar ? 'الكل' : 'All'}</option><option value="ar">{ar ? 'عربي أصلي' : 'Arabic original'}</option><option value="en">{ar ? 'غير عربي' : 'Not Arabic'}</option>
          </select>
        </label>
        <label className="hub-check" title={ar ? 'عناصر بدون نص أو بوصف قصير أو مكرر أو ترخيص غير معروف' : 'Entries without text, with a short or repeated description, or an unknown license'}><input type="checkbox" checked={weak} onChange={(e) => setWeak(e.target.checked)} /><span>{ar ? 'أظهر العناصر الأضعف' : 'Show weaker entries'}</span></label>
        <label className="hub-check"><input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} /><span>{ar ? 'المحتوى متاح هنا' : 'Content shown here'}</span></label>
        </div>
        </details>
        <button type="button" className="hub-reset" onClick={reset}>{ar ? 'مسح الفلاتر' : 'Clear filters'}</button>
        <div className="hub-viewtoggle" role="group" aria-label={ar ? 'طريقة العرض' : 'View'}>
          <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>{ar ? 'شبكة' : 'Grid'}</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>{ar ? 'قائمة' : 'List'}</button>
        </div>
      </div>
      {tool && <p className="hub-note">{ar ? 'يظهر فقط ما حالته «دعم أصلي» أو «متوافق» مع هذه الأداة حسب الوثائق الرسمية.' : 'Only items marked Native support or Compatible for this tool, based on official docs.'} <a href="/docs/#compatibility">{ar ? 'كيف نحدد التوافق' : 'How compatibility is decided'}</a></p>}

      {!base ? (
        <div className="hub-grid" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="hub-card hub-skel" />)}</div>
      ) : results.length === 0 && all ? (
        <div className="hub-empty">
          <p>{ar ? 'ما لقينا نتائج.' : 'No results.'}</p>
          {q.trim().length>=2&&q.trim().length<=80&&<button type="button" className="hub-btn hub-btn-soft" disabled={feedbackSent===q.trim()} onClick={()=>void shareMissingSearch()}>{feedbackSent===q.trim()?(ar?'تم إرسال الاقتراح':'Suggestion sent'):(ar?'اقترح إضافة نتائج لهذا البحث':'Suggest results for this search')}</button>}
          <button type="button" className="hub-reset" onClick={reset}>{ar ? 'مسح الفلاتر' : 'Clear filters'}</button>
        </div>
      ) : (
        <>
          <div className={`hub-grid${view === 'list' ? ' is-list' : ''}`}>{results.slice(0, n).map((e) => <Card key={e.id} e={e} meta={meta} ar={ar} />)}</div>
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
