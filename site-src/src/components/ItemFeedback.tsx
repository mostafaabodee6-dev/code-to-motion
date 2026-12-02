// "Worked for me / didn't work" with tool, version and an optional comment. One answer per signed-in user per
// item (Supabase table ctm_item_feedback, RLS); counts and the last comments come from a public summary function
// that returns no names or emails. Feedback is not a security signal.
import { useEffect, useState } from 'react';

type Summary = { works: number; fails: number; comments: { works: boolean; tool: string | null; tool_version: string | null; comment: string; day: string }[] };

export default function ItemFeedback({ id, ar, tools }: { id: string; ar: boolean; tools: { id: string; name: string }[] }) {
  const [sum, setSum] = useState<Summary | null>(null);
  const [user, setUser] = useState<any>(null);
  const [mine, setMine] = useState<any>(null);
  const [works, setWorks] = useState<boolean | null>(null);
  const [tool, setTool] = useState('');
  const [ver, setVer] = useState('');
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState('');
  const t = (a: string, e: string) => (ar ? a : e);

  async function load() {
    const { sb } = await import('../lib/ctm-supabase');
    const c = sb();
    const { data } = await c.rpc('ctm_item_feedback_summary', { p_item: id });
    if (data) setSum(data as Summary);
    const { data: u } = await c.auth.getUser();
    setUser(u?.user || null);
    if (u?.user) {
      const { data: m } = await c.from('ctm_item_feedback').select('works,tool,tool_version,comment').eq('item_id', id).maybeSingle();
      if (m) { setMine(m); setWorks(m.works); setTool(m.tool || ''); setVer(m.tool_version || ''); setComment(m.comment || ''); }
    }
  }
  useEffect(() => { load().catch(() => setMsg(t('ما قدرنا نحمّل التقييمات.', 'Could not load feedback.'))); }, [id]);

  async function save() {
    if (works === null) return;
    const { sb } = await import('../lib/ctm-supabase');
    const row = { item_id: id, works, tool: tool || null, tool_version: ver.trim().slice(0, 40) || null, comment: comment.trim().slice(0, 500) || null };
    const { error } = await sb().from('ctm_item_feedback').upsert(row, { onConflict: 'item_id,user_id' });
    setMsg(error ? t('ما انحفظ. حاول بعد شوي.', 'Not saved. Try again later.') : t('انحفظ تقييمك، شكرًا.', 'Saved, thanks.'));
    if (!error) load();
  }
  async function signIn() { const { openSignInModal } = await import('../lib/ctm-supabase') as any; openSignInModal?.(); }

  return (
    <section className="hub-panel" aria-labelledby="fb-h">
      <h2 id="fb-h">{t('هل اشتغل معك؟', 'Did it work for you?')}</h2>
      {sum && <p className="hub-small">{t(`اشتغل مع ${sum.works} · ما اشتغل مع ${sum.fails}`, `Worked for ${sum.works} · didn't work for ${sum.fails}`)}{' · '}{t('هذا رأي المستخدمين، مو فحص أمان.', 'User reports, not a safety check.')}</p>}
      {!user ? (
        <p className="hub-small"><button type="button" className="hub-btn hub-btn-soft" onClick={signIn}>{t('سجّل دخول بإيميلك عشان تقيّم', 'Sign in with your email to answer')}</button></p>
      ) : (
        <div className="hub-fb">
          <div role="group" aria-label={t('النتيجة', 'Result')}>
            <button type="button" className={`hub-btn ${works === true ? '' : 'hub-btn-soft'}`} aria-pressed={works === true} onClick={() => setWorks(true)}>{t('اشتغل معي', 'Worked for me')}</button>{' '}
            <button type="button" className={`hub-btn ${works === false ? '' : 'hub-btn-soft'}`} aria-pressed={works === false} onClick={() => setWorks(false)}>{t('ما اشتغل معي', "Didn't work")}</button>
          </div>
          <label>{t('الأداة', 'Tool')} <select value={tool} onChange={(e) => setTool(e.target.value)}><option value="">—</option>{tools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{' '}
          <label>{t('الإصدار', 'Version')} <input value={ver} maxLength={40} onChange={(e) => setVer(e.target.value)} dir="ltr" size={10} /></label>
          <label className="hub-fb-c">{t('تعليق (اختياري، يظهر للعامة بدون اسمك)', 'Comment (optional, shown publicly without your name)')}
            <textarea value={comment} maxLength={500} rows={2} onChange={(e) => setComment(e.target.value)} dir="auto" /></label>
          <button type="button" className="hub-btn" disabled={works === null} onClick={save}>{mine ? t('حدّث تقييمي', 'Update my answer') : t('أرسل', 'Send')}</button>
        </div>
      )}
      {msg && <p className="hub-small" role="status">{msg}</p>}
      {sum && sum.comments.length > 0 && (
        <ul className="hub-fb-list">{sum.comments.map((c, i) => <li key={i}><b>{c.works ? '✓' : '✗'}</b> <span dir="auto">{c.comment}</span> <span className="hub-muted" dir="ltr">{[c.tool, c.tool_version, c.day].filter(Boolean).join(' · ')}</span></li>)}</ul>
      )}
    </section>
  );
}
