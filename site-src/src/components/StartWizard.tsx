import { useEffect, useMemo, useState } from 'react';
import { TYPE_LABEL, lib, setPreferredTool } from '../lib/hub';

// "Start here" in two steps: your AI tool, then what you want to do → up to 10 hand-picked items that are
// marked native or compatible with that tool. The choice is remembered in this browser only.
type Pick = { id: string; n: string; d: string; a?: string | 0; s: string; l: string; x: string[] };
type Goal = { id: string; en: string; ar: string; slots: { type: string; items: Pick[] }[] };
type Tool = { id: string; name: string };
const KEY = 'skilo-start';

export default function StartWizard({ tools, goals }: { tools: Tool[]; goals: Goal[] }) {
  const [ar, setAr] = useState(true);
  const [tool, setTool] = useState('');
  const [goal, setGoal] = useState('');
  useEffect(() => {
    setAr(document.documentElement.lang === 'ar');
    try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s.tool) setTool(s.tool); if (s.goal) setGoal(s.goal); else if (lib().tool) setTool(lib().tool as string); } catch { /* private mode */ }
    const obs = new MutationObserver(() => setAr(document.documentElement.lang === 'ar'));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => obs.disconnect();
  }, []);
  useEffect(() => { if (tool || goal) try { localStorage.setItem(KEY, JSON.stringify({ tool, goal })); } catch { /* ignore */ } }, [tool, goal]);
  const picks = useMemo(() => {
    const g = goals.find((x) => x.id === goal); if (!g || !tool) return [];
    const all = g.slots.flatMap((s) => s.items.map((i) => ({ ...i, y: s.type })));
    return all.filter((i) => i.x.includes(tool)).slice(0, 10);
  }, [goal, tool, goals]);
  const T = (a: string, e: string) => (ar ? a : e);
  const toolName = tools.find((t) => t.id === tool)?.name;
  return (
    <div className="start-wiz">
      <p className="start-step"><b>1</b> {T('وش الأداة اللي تستخدمها؟', 'Which AI tool do you use?')}</p>
      <div className="start-chips" role="radiogroup" aria-label={T('الأداة', 'Tool')}>
        {tools.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={tool === t.id} className={tool === t.id ? 'is-on' : ''}
            onClick={() => { setTool(t.id); setPreferredTool(t.id); }}>{t.name}</button>
        ))}
      </div>
      <p className="start-step"><b>2</b> {T('وش تبغى تسوي؟', 'What do you want to do?')}</p>
      <div className="start-chips" role="radiogroup" aria-label={T('الهدف', 'Goal')}>
        {goals.map((g) => (
          <button key={g.id} type="button" role="radio" aria-checked={goal === g.id} className={goal === g.id ? 'is-on' : ''} onClick={() => setGoal(g.id)}>{T(g.ar, g.en)}</button>
        ))}
      </div>
      <div className="start-results" aria-live="polite">
        {!tool || !goal ? <p className="hub-muted">{T('اختر أداتك وهدفك، ويطلع لك أفضل 10 عناصر تشتغل معها.', 'Pick your tool and goal to see up to 10 items that work with it.')}</p>
          : picks.length === 0 ? <p className="hub-muted">{T(`ما لقينا عناصر مختارة لهذا الهدف مذكور إنها تشتغل مع ${toolName}. جرّب أداة ثانية أو `, `No hand-picked items for this goal are marked as working with ${toolName}. Try another tool or `)}<a href={`/goals/${goal}/`}>{T('افتح صفحة الهدف كاملة', 'open the full goal page')}</a>.</p>
          : <>
              <ol className="start-list">
                {picks.map((i) => (
                  <li key={i.id}><a href={`/i/${i.id}/`}><b dir="auto">{i.n}</b><small>{T(TYPE_LABEL[(i as any).y]?.[1] || '', TYPE_LABEL[(i as any).y]?.[0] || '')} · {i.l} · {i.s}</small><span dir="auto">{(ar && i.a) || i.d}</span></a></li>
                ))}
              </ol>
              <p><a href={`/goals/${goal}/`} className="skilo-btn">{T('كل عناصر هذا الهدف', 'Everything for this goal')}</a></p>
            </>}
      </div>
    </div>
  );
}
