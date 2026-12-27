import type { Lib } from './hub';
const clean = (s: unknown, n = 400) => String(s ?? '').slice(0, n);
const safeId = (s: string) => !!s && !['__proto__', 'constructor', 'prototype'].includes(s);
const entries = (v: unknown) => Object.entries(v && typeof v === 'object' ? v : {});
const at = (v: unknown) => Number.isFinite(Number(v)) ? Number(v) : 0;
function markers(a: unknown, b: unknown): Record<string, number> {
  const out: Record<string, number> = Object.create(null);
  for (const [raw, value] of [...entries(a), ...entries(b)]) {
    const id = clean(raw, 200);
    if (safeId(id)) out[id] = Math.max(out[id] || 0, at(value));
  }
  return out;
}
export function mergeLib(a: Lib, b: any): Lib {
  const out: Lib = { fav: Object.create(null), del: Object.create(null), hist: [], prompts: [], promptDel: Object.create(null), tool: a.tool || (typeof b?.tool === 'string' ? clean(b.tool, 40) : undefined), toolChosen: Boolean(a.toolChosen || b?.toolChosen) };
  const del = markers(a.del,b?.del);
  const favs: Lib['fav'] = Object.create(null);
  for (const [raw, x] of [...entries(b?.fav), ...entries(a.fav)] as [string, any][]) {
    const id = clean(raw, 200);
    if (!safeId(id) || !x || typeof x !== 'object') continue;
    const item = { n: clean(x.n,200), t: clean(x.t,20), h: Number.isFinite(Number(x.h)) ? Number(x.h) : -1, at: at(x.at), ...(x.v ? {v:clean(x.v,80)} : {}) };
    if (!favs[id] || favs[id].at <= item.at) favs[id] = item;
  }
  for (const [id,x] of Object.entries(favs)) if (!(del[id] >= x.at)) out.fav[id] = x;
  // Preserve tombstones to prevent stale devices from restoring deleted data.
  for (const [id,when] of Object.entries(del)) if (!out.fav[id]) out.del![id] = when;
  out.histClearedAt = Math.max(at(a.histClearedAt),at(b?.histClearedAt));
  const hist = [...a.hist, ...(Array.isArray(b?.hist) ? b.hist : [])].filter(x=>x && typeof x==='object').map(x=>({id:clean(x.id,200), n:clean(x.n,200), t:clean(x.t,20), h:at(x.h), at:at(x.at)}));
  out.hist = hist.sort((x,y)=>y.at-x.at).filter((x,i,arr)=>safeId(x.id) && x.at>out.histClearedAt! && arr.findIndex(q=>q.id===x.id)===i).slice(0,60);
  const promptDel = markers(a.promptDel,b?.promptDel);
  const prompts = [...a.prompts, ...(Array.isArray(b?.prompts) ? b.prompts : [])].filter(p=>p && typeof p==='object').map(p=>({id:clean(p.id,60),title:clean(p.title,200),text:clean(p.text,50000),at:at(p.at)}));
  out.prompts = prompts.sort((x,y)=>y.at-x.at).filter((p,i,arr)=>safeId(p.id) && !(promptDel[p.id]>=p.at) && arr.findIndex(q=>q.id===p.id)===i).slice(0,500);
  for (const [id,when] of Object.entries(promptDel)) if (!out.prompts.some(p=>p.id===id)) out.promptDel![id]=when;
  return out;
}
