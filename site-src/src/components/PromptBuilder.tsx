import { useEffect, useMemo, useState } from 'react';
import { getItem, isAr, lib, saveLib, copy } from '../lib/hub';
import { libraryScope, sameLibraryScope } from '../lib/library-storage';

// Variables: {{name}}, ${name} or [name] when it is a single word in brackets.
const VAR = /\{\{\s*([\w؀-ۿ -]{1,40}?)\s*\}\}|\$\{\s*([\w؀-ۿ-]{1,40})\s*\}/g;

function save(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function PromptBuilder() {
  const [ar, setAr] = useState(true);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [vals, setVals] = useState<Record<string, string>>({});
  const [mineId, setMineId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [ready, setReady] = useState(false);
  const [from, setFrom] = useState<{ name: string; url: string } | null>(null);

  useEffect(() => {
    let disposed = false;
    const init = () => {
    const scope = libraryScope(); setReady(scope.ready);
    setTitle(''); setText(''); setMineId(null); setVals({}); setFrom(null); setMsg('');
    if (!scope.ready) return;
    const a = isAr(); setAr(a);
    const p = new URLSearchParams(location.search);
    const mine = p.get('mine');
    if (mine) {
      const x = lib().prompts.find((q) => q.id === mine);
      if (x) { setTitle(x.title); setText(x.text); setMineId(x.id); }
      else if (scope.account) {
        setReady(false);
        import('../lib/library-sync').then(m => m.syncLibrary()).then(() => {
          if (disposed || !sameLibraryScope(scope)) return;
          const saved = lib().prompts.find(q => q.id === mine);
          if (saved) { setTitle(saved.title); setText(saved.text); setMineId(saved.id); }
          else setMsg(a ? 'البرومبت غير موجود في هذا الحساب.' : 'Prompt not found in this account.');
          setReady(true);
        }).catch(() => { if (!disposed && sameLibraryScope(scope)) setReady(true); });
      } else setMsg(a ? 'البرومبت غير موجود في هذا الحساب.' : 'Prompt not found in this account.');
    } else if (p.get('id')) {
      getItem(p.get('id')!).then((it) => {
        if (disposed || !sameLibraryScope(scope)) return;
        if (it?.content) { setTitle(it.title || it.name); setText(it.content); setFrom({ name: it.source.name, url: it.source.url }); }
        else setMsg(a ? 'هذا البرومبت لا يمكن عرضه هنا بسبب ترخيصه.' : 'This prompt cannot be shown here because of its license.');
      });
    } else {
      setTitle(a ? 'مثال: كاتب منشورات' : 'Example: post writer');
      setText(a ? 'اكتب منشورًا قصيرًا عن {{الموضوع}} موجهًا إلى {{الجمهور}}.\nالأسلوب: {{الأسلوب}}.\nاختم بسؤال يفتح النقاش.'
        : 'Write a short post about {{topic}} for {{audience}}.\nTone: {{tone}}.\nEnd with a question that starts a discussion.');
    }
    };
    window.addEventListener('skilo-lib-scope',init); init();
    return () => { disposed = true; window.removeEventListener('skilo-lib-scope',init); };
  }, []);

  const vars = useMemo(() => {
    const out: string[] = [];
    for (const m of text.matchAll(VAR)) { const v = (m[1] || m[2]).trim(); if (!out.includes(v)) out.push(v); }
    return out;
  }, [text]);
  const filled = useMemo(() => text.replace(VAR, (all, a, b) => { const v = vals[(a || b).trim()]; return v ? v : all; }), [text, vals]);
  const missing = vars.filter((v) => !vals[v]);

  const store = () => {
    const scope = libraryScope();
    if (!scope.ready) return;
    const l = lib(); const id = mineId || crypto.randomUUID();
    l.prompts = [{ id, title: title.slice(0, 200), text: text.slice(0, 50000), at: Date.now() }, ...l.prompts.filter((p) => p.id !== id)];
    if (l.promptDel) delete l.promptDel[id];
    if (saveLib(l, scope)) { setMineId(id); setMsg(ar ? 'تم الحفظ في مكتبتي.' : 'Saved to My Library.'); }
    else setMsg(ar ? 'تعذر الحفظ.' : 'Could not save.');
  };
  const fname = (title || 'prompt').replace(/[^\w؀-ۿ-]+/g, '-').slice(0, 60);

  return (
    <div className="hub-builder" data-no-i18n>
      {from && <p className="hub-note">{ar ? 'مأخوذ من ' : 'From '}<a href={from.url} target="_blank" rel="noopener noreferrer">{from.name}</a>{ar ? '. التعديل هنا لا يغيّر الأصل.' : '. Editing here does not change the original.'}</p>}
      <label className="hub-field"><span>{ar ? 'العنوان' : 'Title'}</span><input value={title} disabled={!ready} onChange={(e) => setTitle(e.target.value)} dir="auto" /></label>
      <label className="hub-field"><span>{ar ? 'نص البرومبت — ضع المتغيرات بين {{ }}' : 'Prompt text — put variables in {{ }}'}</span>
        <textarea value={text} disabled={!ready} onChange={(e) => setText(e.target.value)} rows={10} dir="auto" /></label>

      {vars.length > 0 && (
        <fieldset className="hub-vars">
          <legend>{ar ? `المتغيرات (${vars.length})` : `Variables (${vars.length})`}</legend>
          {vars.map((v) => (
            <label className="hub-field" key={v}><span dir="auto">{v}</span>
              <input value={vals[v] || ''} onChange={(e) => setVals({ ...vals, [v]: e.target.value })} dir="auto" /></label>
          ))}
        </fieldset>
      )}

      <div className="hub-panel">
        <div className="hub-panel-head"><h2>{ar ? 'النتيجة' : 'Result'}</h2>
          {missing.length > 0 && <small className="hub-muted">{ar ? `باقي ${missing.length} متغير بدون قيمة` : `${missing.length} variable(s) still empty`}</small>}</div>
        <pre className="hub-raw" dir="auto">{filled}</pre>
        <div className="hub-actions">
          <button type="button" className="hub-btn" onClick={async () => setMsg((await copy(filled)) ? (ar ? 'تم النسخ.' : 'Copied.') : (ar ? 'تعذر النسخ.' : 'Copy failed.'))}>{ar ? 'نسخ النتيجة' : 'Copy result'}</button>
          <button type="button" className="hub-btn hub-btn-soft" disabled={!ready} onClick={store}>{ar ? 'حفظ في مكتبتي' : 'Save to My Library'}</button>
          <button type="button" className="hub-btn hub-btn-soft" onClick={() => save(fname + '.txt', filled)}>TXT</button>
          <button type="button" className="hub-btn hub-btn-soft" onClick={() => save(fname + '.md', `# ${title}\n\n${filled}\n`)}>MD</button>
          <span role="status" className="hub-muted">{msg}</span>
        </div>
      </div>
    </div>
  );
}
