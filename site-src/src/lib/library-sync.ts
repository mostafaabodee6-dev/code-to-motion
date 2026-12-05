// My Library across devices: when signed in, the browser copy is merged with one row in Supabase
// (ctm_user_library, readable and writable only by its owner through RLS). Without an account nothing leaves the browser.
import { lib, saveLib, type Lib } from './hub';

const clean = (s: unknown, n = 400) => String(s ?? '').slice(0, n);

// Union of both copies. Saved items: the newer of "saved at" and "removed at" wins on each id.
// History: newest 60. Prompts: newest copy of each id, 500 max. The preferred tool: the local one if set.
export function mergeLib(a: Lib, b: any): Lib {
  const out: Lib = { fav: {}, del: {}, hist: [], prompts: [], tool: a.tool || (b && typeof b.tool === 'string' ? clean(b.tool, 40) : undefined) };
  const del: Record<string, number> = { ...(a.del || {}) };
  for (const [id, at] of Object.entries<any>((b && b.del) || {})) del[clean(id, 200)] = Math.max(del[id] || 0, Number(at) || 0);
  const favs: Lib['fav'] = {};
  for (const [id, x] of Object.entries<any>((b && b.fav) || {})) favs[clean(id, 200)] = { n: clean(x.n, 200), t: clean(x.t, 20), h: Number(x.h) || -1, at: Number(x.at) || 0, ...(x.v ? { v: clean(x.v, 80) } : {}) };
  for (const [id, x] of Object.entries(a.fav)) if (!favs[id] || favs[id].at <= x.at) favs[id] = x;
  for (const [id, x] of Object.entries(favs)) if (!(del[id] > x.at)) out.fav[id] = x;
  // keep markers for 90 days, enough for every device to see them
  const old = Date.now() - 90 * 864e5;
  for (const [id, at] of Object.entries(del)) if (at > old && !out.fav[id]) out.del![id] = at;
  const hist = [...a.hist, ...(Array.isArray(b?.hist) ? b.hist : []).map((x: any) => ({ id: clean(x.id, 200), n: clean(x.n, 200), t: clean(x.t, 20), h: Number(x.h) || -1, at: Number(x.at) || 0 }))];
  out.hist = hist.sort((x, y) => y.at - x.at).filter((x, i, arr) => x.id && arr.findIndex((q) => q.id === x.id) === i).slice(0, 60);
  const prompts = [...a.prompts, ...(Array.isArray(b?.prompts) ? b.prompts : []).map((p: any) => ({ id: clean(p.id, 60), title: clean(p.title, 200), text: clean(p.text, 50000), at: Number(p.at) || 0 }))];
  out.prompts = prompts.sort((x, y) => y.at - x.at).filter((p, i, arr) => p.id && arr.findIndex((q) => q.id === p.id) === i).slice(0, 500);
  return out;
}

// The library as last written by a sync, so a page can tell its own later edits from the sync's write.
export let lastSynced = '';
export type SyncState = { user: string | null; at?: number; error?: boolean };

// Pull, merge, save locally, push back. Returns who is signed in (email) or null.
export async function syncLibrary(): Promise<SyncState> {
  const { sb } = await import('./ctm-supabase');
  const c = sb();
  const { data: u } = await c.auth.getUser();
  if (!u?.user) return { user: null };
  const { data, error } = await c.from('ctm_user_library').select('data').maybeSingle();
  if (error) return { user: u.user.email || '', error: true };
  const merged = mergeLib(lib(), data?.data || {});
  lastSynced = JSON.stringify(merged);
  saveLib(merged);
  const { error: e2 } = await c.from('ctm_user_library').upsert({ user_id: u.user.id, data: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  return { user: u.user.email || '', at: Date.now(), error: !!e2 };
}
