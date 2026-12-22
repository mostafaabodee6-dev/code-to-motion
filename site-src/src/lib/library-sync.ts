// Account-scoped local state and compare-and-swap remote writes. A failed
// concurrent write is re-read and merged, never silently overwritten.
import { lib, saveLib, type Lib } from './hub';
import { libraryScope, sameLibraryScope } from './library-storage';
import { mergeLib } from './library-model';
export { mergeLib } from './library-model';
let syncedScope = -1;
let lastSynced = '';
export type SyncState = { user: string | null; at?: number; error?: boolean };
export function isLibrarySynced(): boolean {
  return syncedScope === libraryScope().epoch && JSON.stringify(lib()) === lastSynced;
}
let pending: Promise<unknown> = Promise.resolve();

async function runSync(): Promise<SyncState> {
  const scope = libraryScope();
  if (!scope.account || !scope.ready) return { user: null };
  const { sb } = await import('./ctm-supabase');
  const c = sb();
  const { data: u } = await c.auth.getUser();
  if (!u?.user || u.user.id !== scope.account || !sameLibraryScope(scope)) return { user: null };
  const user = u.user.email || u.user.id;
  for (let retry = 0; retry < 4; retry++) {
    const { data, error } = await c.from('ctm_user_library').select('data,updated_at').eq('user_id',scope.account).maybeSingle();
    if (!sameLibraryScope(scope)) return {user:null};
    if (error) return {user,error:true};
    const merged = mergeLib(lib(),data?.data || {});
    if (new TextEncoder().encode(JSON.stringify(merged)).byteLength > 195000) return {user,error:true};
    const updated = new Date(Math.max(Date.now(), (Date.parse(data?.updated_at || '') || 0) + 1)).toISOString();
    // Postgres supplies timestamps with greater precision; the comparison is
    // with the exact version read from the database, not a client-side guess.
    let result;
    if (data) {
      result = await c.from('ctm_user_library').update({data:merged,updated_at:updated})
        .eq('user_id',scope.account).eq('updated_at',data.updated_at).select('user_id').maybeSingle();
    } else {
      result = await c.from('ctm_user_library').insert({user_id:scope.account,data:merged,updated_at:updated}).select('user_id').maybeSingle();
    }
    if (!sameLibraryScope(scope)) return {user:null};
    if (result.error && result.error.code !== '23505') return {user,error:true};
    if (!result.data) continue;
    // Preserve edits made locally while the network call was in flight.
    syncedScope = scope.epoch;
    lastSynced = JSON.stringify(merged);
    const current = mergeLib(lib(),merged);
    if (JSON.stringify(lib()) !== JSON.stringify(current) && !saveLib(current,scope)) return {user,error:true};
    return {user,at:Date.now()};
  }
  return {user,error:true};
}
export function syncLibrary(): Promise<SyncState> {
  const scope = libraryScope();
  const next = pending.catch(()=>{}).then(()=>sameLibraryScope(scope) ? runSync() : {user:null});
  pending = next;
  return next;
}
export async function syncLibraryIfChanged() {
  if (libraryScope().account && !isLibrarySynced()) return syncLibrary();
}
