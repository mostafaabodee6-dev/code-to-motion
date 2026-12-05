import { useEffect, useState } from 'react';
import { lib, saveLib, removeFav, getItem, isAr, L, TYPE_LABEL, itemUrl, type Lib } from '../lib/hub';
import { syncLibrary, lastSynced, type SyncState } from '../lib/library-sync';

type Alert = { id: string; kind: 'gone' | 'changed' | 'warn' | 'blocked'; v?: string };
import { TypeMark } from './HubExplorer';

export default function HubLibrary() {
  const [ar, setAr] = useState(true);
  const [l, setL] = useState<Lib>({ fav: {}, hist: [], prompts: [] });
  const [tab, setTab] = useState<'fav' | 'hist' | 'prompts'>('fav');
  const [msg, setMsg] = useState('');
  const [sync, setSync] = useState<SyncState | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    setAr(isAr()); setL(lib());
    const on = () => setL(lib());
    window.addEventListener('skilo-lib', on); window.addEventListener('storage', on);
    syncLibrary().then((r) => { setSync(r); setL(lib()); }).catch(() => setSync({ user: null }));
    // Check saved items against the catalog: removed, changed since saved, or flagged by the security scan.
    (async () => {
      const out: Alert[] = [];
      const favs = Object.entries(lib().fav).slice(0, 120);
      await Promise.all(favs.map(async ([id, x]) => {
        let it: any; try { it = await getItem(id); } catch { return; }
        if (!it) { out.push({ id, kind: 'gone' }); return; }
        const sc = it.scan?.s;
        if (sc === 'blocked' || sc === 'warn') out.push({ id, kind: sc });
        if (x.v && it.hash && x.v !== it.hash) out.push({ id, kind: 'changed', v: it.hash });
        else if (!x.v && it.hash) { const c = lib(); if (c.fav[id]) { c.fav[id].v = it.hash; saveLib(c); } }
      }));
      setAlerts(out);
    })();
    return () => { window.removeEventListener('skilo-lib', on); window.removeEventListener('storage', on); };
  }, []);
  // push later changes to the account (a short pause groups several clicks)
  useEffect(() => {
    if (!sync?.user || JSON.stringify(l) === lastSynced) return;
    const h = setTimeout(() => syncLibrary().then(setSync).catch(() => {}), 1500);
    return () => clearTimeout(h);
  }, [l]);

  const update = (next: Lib) => { saveLib(next); setL({ ...next }); };
  const exportLib = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(lib(), null, 2)], { type: 'application/json' }));
    a.download = `skilo-library-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  const importLib = (f: File) => {
    f.text().then((t) => {
      const v = JSON.parse(t);
      if (!v || typeof v.fav !== 'object' || !Array.isArray(v.hist) || !Array.isArray(v.prompts)) throw new Error('format');
      const cur = lib();
      const clean = (s: unknown, n = 400) => String(s ?? '').slice(0, n);
      for (const [id, x] of Object.entries<any>(v.fav)) cur.fav[clean(id, 200)] = { n: clean(x.n, 200), t: clean(x.t, 20), h: Number(x.h) || -1, at: Number(x.at) || Date.now() };
      cur.prompts = [...v.prompts.map((p: any) => ({ id: clean(p.id, 60), title: clean(p.title, 200), text: clean(p.text, 50000), at: Number(p.at) || Date.now() })), ...cur.prompts]
        .filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i).slice(0, 500);
      update(cur); setMsg(ar ? 'تم الاستيراد.' : 'Imported.');
    }).catch(() => setMsg(ar ? 'الملف غير صالح.' : 'That file is not a Skilo library export.'));
  };

  const favs = Object.entries(l.fav).sort((a, b) => b[1].at - a[1].at);
  const Row = ({ id, n, t, h, onRemove }: { id: string; n: string; t: string; h: number; onRemove?: () => void }) => (
    <li className="hub-row">
      <TypeMark t={t} />
      <a href={itemUrl(id, h)} dir="auto">{n}</a>
      <small className="hub-muted">{L(TYPE_LABEL[t], ar)}</small>
      {onRemove && <button type="button" className="hub-btn hub-btn-soft" onClick={onRemove}>{ar ? 'إزالة' : 'Remove'}</button>}
    </li>
  );

  return (
    <div className="hub-library" data-no-i18n>
      <p className="hub-note" role="status">
        {sync?.user ? (sync.error
          ? (ar ? 'ما قدرنا نزامن مع حسابك هالمرة (يمكن المكتبة كبيرة مرة). نسختك محفوظة في هذا المتصفح.' : 'Could not sync with your account this time (the library may be too large). Your copy is kept in this browser.')
          : (ar ? `مكتبتك متزامنة مع حسابك (${sync.user})، وتلقاها في أي جهاز تسجل فيه دخول.` : `Your library is synced with your account (${sync.user}) and follows you to any device you sign in on.`))
          : (ar ? 'مكتبتك محفوظة في هذا المتصفح. سجّل دخول عشان تتزامن مع حسابك وتلقاها في أي جهاز، أو صدّرها كملف.' : 'Your library is stored in this browser. Sign in to sync it with your account on every device, or export it as a file.')}
      </p>
      {alerts.length > 0 && (
        <section className="hub-warn lib-alerts" aria-label={ar ? 'تنبيهات المحفوظات' : 'Saved item alerts'}>
          <b>{ar ? `تنبيهات (${alerts.length})` : `Alerts (${alerts.length})`}</b>
          <ul>{alerts.map((a) => (
            <li key={a.id + a.kind}>
              <a href={itemUrl(a.id)} dir="auto">{l.fav[a.id]?.n || a.id}</a>{' — '}
              {a.kind === 'gone' ? (ar ? 'انشال من Skilo (المصدر حذفه أو تغيّر مكانه).' : 'removed from Skilo (deleted or moved at the source).')
                : a.kind === 'changed' ? (ar ? 'تغيّر محتواه من يوم حفظته. راجعه قبل تحدّث نسختك.' : 'its content changed since you saved it. Review it before updating your copy.')
                : a.kind === 'blocked' ? (ar ? 'فحص الأمان صار يحظره. لا تستخدمه.' : 'the security scan now blocks it. Do not use it.')
                : (ar ? 'فحص الأمان لقى ملاحظة. اقرأ التفاصيل في صفحته.' : 'the security scan found something. Read the details on its page.')}
              {a.kind === 'changed' && <button type="button" className="hub-btn hub-btn-soft" onClick={() => { const c = lib(); if (c.fav[a.id]) c.fav[a.id].v = a.v; update(c); setAlerts(alerts.filter((x) => x !== a)); }}>{ar ? 'شفته' : 'Seen'}</button>}
              {a.kind === 'gone' && <button type="button" className="hub-btn hub-btn-soft" onClick={() => { const c = lib(); removeFav(c, a.id); update(c); setAlerts(alerts.filter((x) => x !== a)); }}>{ar ? 'شيله' : 'Remove'}</button>}
            </li>))}</ul>
        </section>
      )}
      <div className="hub-chips" role="tablist">
        {([['fav', ar ? `المحفوظات (${favs.length})` : `Saved (${favs.length})`], ['hist', ar ? `آخر ما فتحته (${l.hist.length})` : `Recently opened (${l.hist.length})`], ['prompts', ar ? `برومبتاتي (${l.prompts.length})` : `My prompts (${l.prompts.length})`]] as const).map(([k, label]) => (
          <button type="button" role="tab" aria-selected={tab === k} key={k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'fav' && (favs.length ? <ul className="hub-list">{favs.map(([id, x]) => <Row key={id} id={id} n={x.n} t={x.t} h={x.h} onRemove={() => { const c = lib(); removeFav(c, id); update(c); }} />)}</ul>
        : <p className="hub-empty">{ar ? 'ما حفظت شي للحين. اضغط علامة الحفظ على أي عنصر.' : 'Nothing saved yet. Use the bookmark on any item.'} <a href="/explore/">{ar ? 'استكشف' : 'Explore'}</a></p>)}
      {tab === 'hist' && (l.hist.length ? <>
          <ul className="hub-list">{l.hist.map((x) => <Row key={x.id} {...x} />)}</ul>
          <button type="button" className="hub-btn hub-btn-soft" onClick={() => update({ ...lib(), hist: [] })}>{ar ? 'مسح السجل' : 'Clear history'}</button>
        </> : <p className="hub-empty">{ar ? 'السجل فاضي.' : 'No history yet.'}</p>)}
      {tab === 'prompts' && (l.prompts.length ? (
        <ul className="hub-list">{l.prompts.map((p) => (
          <li className="hub-row" key={p.id}>
            <TypeMark t="prompt" />
            <a href={`/prompt-builder/?mine=${encodeURIComponent(p.id)}`} dir="auto">{p.title || (ar ? 'بدون عنوان' : 'Untitled')}</a>
            <small className="hub-muted">{new Date(p.at).toLocaleDateString(ar ? 'ar' : 'en')}</small>
            <button type="button" className="hub-btn hub-btn-soft" onClick={() => update({ ...lib(), prompts: lib().prompts.filter((q) => q.id !== p.id) })}>{ar ? 'حذف' : 'Delete'}</button>
          </li>))}
        </ul>) : <p className="hub-empty">{ar ? 'ما عندك برومبتات محفوظة.' : 'No saved prompts.'} <a href="/prompt-builder/">{ar ? 'افتح منشئ البرومبت' : 'Open Prompt Builder'}</a></p>)}

      <div className="hub-actions" style={{ marginTop: 24 }}>
        <button type="button" className="hub-btn" onClick={exportLib}>{ar ? 'تصدير المكتبة (JSON)' : 'Export library (JSON)'}</button>
        <label className="hub-btn hub-btn-soft">{ar ? 'استيراد' : 'Import'}<input type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importLib(e.target.files[0])} /></label>
        <span role="status" className="hub-muted">{msg}</span>
      </div>
    </div>
  );
}
