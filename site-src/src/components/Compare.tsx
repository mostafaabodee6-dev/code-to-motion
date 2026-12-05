import { useEffect, useState } from 'react';
import { getItem, getMeta, isAr, L, TYPE_LABEL, REVIEW_LABEL, itemUrl, installFor, type Item, type Meta } from '../lib/hub';

// Compare up to 3 catalog items side by side. The list lives in the URL (?ids=a,b,c) so a comparison can be shared,
// and in this browser (skilo-compare) so "Add to compare" on item pages builds it up.
import { compareList, setCompareList } from '../lib/compare';

const SCAN: Record<string, [string, string]> = { clean: ['No risks found', 'ما لقينا مخاطر'], warn: ['Caution', 'انتبه'], blocked: ['Blocked', 'محظور'], unscanned: ['Not scanned', 'ما انفحص'] };
const idFrom = (s: string) => { const m = s.trim().match(/\/i\/([^/?#]+)/); return decodeURIComponent(m ? m[1] : s.trim()); };

export default function Compare() {
  const [ar, setAr] = useState(true);
  const [ids, setIds] = useState<string[]>([]);
  const [items, setItems] = useState<Record<string, Item | null>>({});
  const [meta, setMeta] = useState<Meta | null>(null);
  const [add, setAdd] = useState('');

  useEffect(() => {
    setAr(isAr());
    const q = new URLSearchParams(location.search).get('ids');
    setIds(q ? q.split(',').map(idFrom).filter(Boolean).slice(0, 3) : compareList());
    getMeta().then(setMeta).catch(() => {});
  }, []);
  useEffect(() => {
    setCompareList(ids);
    const u = new URL(location.href);
    if (ids.length) u.searchParams.set('ids', ids.join(',')); else u.searchParams.delete('ids');
    history.replaceState(null, '', u);
    ids.filter((id) => !(id in items)).forEach((id) => getItem(id).then((it) => setItems((p) => ({ ...p, [id]: it }))).catch(() => setItems((p) => ({ ...p, [id]: null }))));
  }, [ids]);

  const cc = meta?.tools.find((t) => t.id === 'claude-code');
  const rows: [string, string, (it: Item) => any][] = [
    ['Type', 'النوع', (it) => L(TYPE_LABEL[it.type], ar)],
    ['Description', 'الوصف', (it) => <span dir="auto">{(it.ar && ar ? it.ar : it.description || '').slice(0, 220)}</span>],
    ['Source', 'المصدر', (it) => <a href={`/sources/${it.source.id}/`}>{it.source.name}</a>],
    ['License', 'الترخيص', (it) => it.license.spdx],
    ['Listing', 'التصنيف', (it) => L(REVIEW_LABEL[it.review], ar) || it.review],
    ['Security scan', 'فحص الأمان', (it) => { const s = (it as any).scan?.s || 'unscanned'; return <span className={`hub-scan hub-scan-${s}`}>{(SCAN[s] || SCAN.unscanned)[ar ? 1 : 0]}</span>; }],
    ['Works with', 'يشتغل مع', (it) => Object.entries(it.compat || {}).filter(([, v]) => v === 'native' || v === 'compatible').map(([k]) => meta?.tools.find((t) => t.id === k)?.name || k).join('، ') || '—'],
    ['Repository stars', 'نجوم المستودع', (it) => (typeof (it.source as any).stars === 'number' ? `★ ${(it.source as any).stars.toLocaleString('en-US')}` : '—')],
    ['Repository updated', 'آخر تحديث للمستودع', (it) => (it.source as any).pushed || '—'],
    ['Last change seen', 'آخر تغيير رصدناه', (it) => (it as any).updated || '—'],
    ['Full text on Skilo', 'النص كامل في Skilo', (it) => (it.content ? (ar ? 'نعم' : 'Yes') : (ar ? 'لا، رابط المصدر بس' : 'No, source link only'))],
    ['Install in Claude Code', 'التثبيت في Claude Code', (it) => { const c = cc && installFor(it, cc).find((x) => x.code)?.code; return c ? <code dir="ltr" className="cmp-code">{c}</code> : '—'; }],
  ];
  const loaded = ids.map((id) => items[id]);

  return (
    <div className="cmp">
      <form className="cmp-add" onSubmit={(e) => { e.preventDefault(); const id = idFrom(add); if (id && !ids.includes(id) && ids.length < 3) setIds([...ids, id]); setAdd(''); }}>
        <input className="skilo-input" dir="ltr" value={add} onChange={(e) => setAdd(e.target.value)} placeholder={ar ? 'الصق رابط عنصر من Skilo (حتى 3)' : 'Paste a Skilo item link (up to 3)'} aria-label={ar ? 'رابط العنصر' : 'Item link'} disabled={ids.length >= 3} />
        <button className="hub-btn" type="submit" disabled={ids.length >= 3}>{ar ? 'أضف' : 'Add'}</button>
      </form>
      {ids.length === 0 ? (
        <p className="hub-muted">{ar ? 'ما فيه عناصر للمقارنة. افتح أي عنصر واضغط «أضف للمقارنة»، أو الصق رابطه هنا.' : 'Nothing to compare yet. Open any item and press "Add to compare", or paste its link here.'} <a href="/explore/">{ar ? 'استكشف' : 'Explore'}</a></p>
      ) : (
        <div className="cmp-wrap" tabIndex={0} role="region" aria-label={ar ? 'جدول المقارنة' : 'Comparison table'}>
          <table className="cmp-table">
            <thead><tr><th scope="col"><span className="sr-only">{ar ? 'الخاصية' : 'Field'}</span></th>
              {ids.map((id, n) => (
                <th scope="col" key={id}>
                  {loaded[n] ? <a href={itemUrl(id)} dir="auto">{loaded[n]!.title || loaded[n]!.name}</a> : loaded[n] === null ? <span>{ar ? 'ما لقيناه' : 'Not found'} <code dir="ltr">{id}</code></span> : <span className="hub-muted">…</span>}
                  <button type="button" className="cmp-x" onClick={() => setIds(ids.filter((x) => x !== id))} aria-label={ar ? 'شيله من المقارنة' : 'Remove from comparison'}>×</button>
                </th>))}
            </tr></thead>
            <tbody>
              {rows.map(([en, a, f]) => (
                <tr key={en}><th scope="row">{ar ? a : en}</th>{ids.map((id, n) => <td key={id}>{loaded[n] ? f(loaded[n]!) : ''}</td>)}</tr>))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hub-small">{ar ? 'الأرقام من مصادرها (GitHub وفحص Skilo الثابت). الفحص مو ضمان أمان.' : 'Figures come from their sources (GitHub and Skilo\'s static scan). The scan is not a safety guarantee.'}</p>
    </div>
  );
}
