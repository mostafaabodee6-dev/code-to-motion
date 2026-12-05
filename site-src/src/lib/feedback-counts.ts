// "Worked for me / didn't work" counts for every rated item, from the public summary function
// ctm_feedback_counts (counts only: no names, comments or user ids). One request per page view, cached for 10 minutes.
// Plain fetch keeps the Supabase client out of the explore page.
const URL_ = 'https://jymqwpfiecacwzpkjmjc.supabase.co/rest/v1/rpc/ctm_feedback_counts';
const KEY = 'sb_publishable_O88OJ8myJEClZWvWmV_R2Q_XrDRrn-S';
export type Counts = Record<string, [number, number]>;
let p: Promise<Counts> | null = null;
export function feedbackCounts(): Promise<Counts> {
  if (p) return p;
  try { const c = JSON.parse(sessionStorage.getItem('skilo-fb') || 'null'); if (c && Date.now() - c.at < 6e5) return (p = Promise.resolve(c.v)); } catch {}
  p = fetch(URL_, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' })
    .then((r) => (r.ok ? r.json() : {})).then((v) => { const out = v && typeof v === 'object' ? v : {}; try { sessionStorage.setItem('skilo-fb', JSON.stringify({ at: Date.now(), v: out })); } catch {} return out; })
    .catch(() => ({}));
  return p;
}
