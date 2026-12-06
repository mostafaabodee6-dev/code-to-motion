import { useEffect, useState } from 'react';

// "Did it work?" right after someone copies an install command. No account: one vote per network address per item
// (the server keeps a hashed address only). The answer is remembered in this browser so we do not ask twice.
const RPC = 'https://jymqwpfiecacwzpkjmjc.supabase.co/rest/v1/rpc/ctm_quick_vote';
const KEY = 'sb_publishable_O88OJ8myJEClZWvWmV_R2Q_XrDRrn-S';
const STORE = 'skilo-votes';
const read = (): Record<string, 1 | 0> => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } };

export default function QuickVote({ id, tool, ar, show }: { id: string; tool?: string; ar: boolean; show: boolean }) {
  const [state, setState] = useState<'ask' | 'sending' | 'done' | 'error' | 'hidden'>('hidden');
  useEffect(() => { if (show) setState(id in read() ? 'hidden' : 'ask'); }, [show, id]);
  if (state === 'hidden') return null;
  const send = async (works: boolean) => {
    setState('sending');
    try {
      const r = await fetch(RPC, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_item: id, p_works: works, p_tool: tool || null }) });
      if (!r.ok || (await r.json()) !== true) throw new Error();
      const v = read(); v[id] = works ? 1 : 0; try { localStorage.setItem(STORE, JSON.stringify(v)); } catch {}
      try { sessionStorage.removeItem('skilo-fb'); } catch {}
      setState('done');
    } catch { setState('error'); }
  };
  return (
    <div className="hub-qvote" role="status" aria-live="polite">
      {state === 'done' ? <span>{ar ? 'شكرًا! تقييمك يساعد غيرك يختار.' : 'Thanks! Your answer helps others choose.'}</span>
        : state === 'error' ? <span>{ar ? 'ما قدرنا نحفظ تقييمك الحين. جرّب بعدين.' : 'Could not save your answer right now. Try later.'}</span>
        : <>
          <span>{ar ? 'بعد ما تجربه: اشتغل معك؟' : 'Once you try it: did it work?'}</span>
          <button type="button" className="hub-btn hub-btn-soft" disabled={state === 'sending'} onClick={() => send(true)} aria-label={ar ? 'اشتغل' : 'It worked'}>👍 {ar ? 'اشتغل' : 'Worked'}</button>
          <button type="button" className="hub-btn hub-btn-soft" disabled={state === 'sending'} onClick={() => send(false)} aria-label={ar ? 'ما اشتغل' : 'It did not work'}>👎 {ar ? 'ما اشتغل' : "Didn't"}</button>
          <button type="button" className="hub-qvote-x" onClick={() => setState('hidden')} aria-label={ar ? 'إخفاء' : 'Hide'}>×</button>
        </>}
    </div>
  );
}
