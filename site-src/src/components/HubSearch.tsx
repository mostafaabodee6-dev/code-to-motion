import { useEffect, useRef, useState } from 'react';
import { getIndexProgressive, search, isAr, L, TYPE_LABEL, itemUrl, entryUrl, type Entry } from '../lib/hub';
import { TypeMark } from './HubExplorer';

// Global quick search: Ctrl/Cmd + K or "/" from anywhere, or any [data-hub-search] button.
export default function HubSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [all, setAll] = useState<Entry[] | null>(null);
  const [res, setRes] = useState<Entry[]>([]);
  const [sel, setSel] = useState(0);
  const [ar, setAr] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const last = useRef<Element | null>(null);

  useEffect(() => {
    setAr(isAr());
    const show = () => { last.current = document.activeElement; setOpen(true); };
    const key = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopImmediatePropagation(); show(); }
      else if (e.key === '/' && !typing) { e.preventDefault(); show(); }
    };
    const click = (e: MouseEvent) => { const b = (e.target as HTMLElement)?.closest('[data-hub-search]'); if (b) { e.preventDefault(); show(); } };
    window.addEventListener('keydown', key, true); document.addEventListener('click', click);
    return () => { window.removeEventListener('keydown', key, true); document.removeEventListener('click', click); };
  }, []);
  useEffect(() => {
    if (!open) { (last.current as HTMLElement | null)?.focus?.(); return; }
    setTimeout(() => input.current?.focus(), 10);
    if (!all) getIndexProgressive(undefined, (list) => setAll(list)).catch(() => setAll([]));
  }, [open]);
  useEffect(() => { if (all) { setRes(q.trim() ? search(all, q, 12) : []); setSel(0); } }, [q, all]);

  if (!open) return null;
  const go = (e?: Entry) => { location.href = e ? entryUrl(e) : `/explore/?q=${encodeURIComponent(q)}`; };
  return (
    <div className="hub-modal" role="dialog" aria-modal="true" aria-label={ar ? 'بحث سريع' : 'Quick search'} data-no-i18n
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="hub-modal-box">
        <div className="hub-searchbar">
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} dir="auto" type="search"
            placeholder={ar ? 'ابحث في كل Skilo…' : 'Search all of Skilo…'} aria-label={ar ? 'بحث' : 'Search'}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              else if (e.key === 'ArrowDown') { e.preventDefault(); setSel(Math.min(sel + 1, res.length)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(Math.max(sel - 1, 0)); }
              else if (e.key === 'Enter') go(res[sel]);
            }} />
          <kbd>Esc</kbd>
        </div>
        {!all ? <p className="hub-muted hub-pad">{ar ? 'جاري التحميل…' : 'Loading…'}</p> : (
          <ul className="hub-quick" role="listbox">
            {res.map((e, i) => (
              <li key={e.id} role="option" aria-selected={i === sel} className={i === sel ? 'is-on' : ''} onMouseEnter={() => setSel(i)} onClick={() => go(e)}>
                <TypeMark t={e.t!} /><span dir="auto">{e.n}</span><small>{L(TYPE_LABEL[e.t!], ar)}</small>
              </li>
            ))}
            {q.trim() && <li role="option" aria-selected={sel === res.length} className={sel === res.length ? 'is-on' : ''} onClick={() => go()}>
              <span>{ar ? `كل النتائج لـ «${q}»` : `All results for "${q}"`}</span></li>}
          </ul>
        )}
      </div>
    </div>
  );
}
