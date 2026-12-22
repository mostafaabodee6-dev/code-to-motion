// Account-specific browser storage. Never infer ownership of the old shared
// library; keep it as an explicit recovery export rather than auto-uploading it.
export type LibraryScope = { key: string; epoch: number; account: string | null; ready: boolean };
const PREFIX = 'skilo-library-v2:';
export const LEGACY_KEY = 'skilo-library-v1';
let scope: LibraryScope = { key: PREFIX + 'pending', epoch: 0, account: null, ready: false };
export function libraryScope(): LibraryScope { return scope; }
export function setLibraryAccount(account: string | null) {
  if (scope.ready && scope.account === account) return;
  scope = { key: PREFIX + (account ? 'user:' + account : 'guest'), epoch: scope.epoch + 1, account, ready: true };
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('skilo-lib-scope'));
}
export function sameLibraryScope(snapshot: LibraryScope): boolean {
  return snapshot.epoch === scope.epoch && snapshot.key === scope.key;
}
export function readLibrary<T>(empty: () => T): T {
  try {
    if (!scope.ready) return empty();
    const raw = localStorage.getItem(scope.key);
    return raw ? JSON.parse(raw) as T : empty();
  } catch { return empty(); }
}
export function writeLibrary(value: unknown, expected = scope): boolean {
  if (!scope.ready || !sameLibraryScope(expected)) return false;
  try {
    localStorage.setItem(scope.key, JSON.stringify(value));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('skilo-lib'));
    return true;
  } catch { return false; }
}
export function legacyLibrary(): string | null {
  try { return scope.ready ? localStorage.getItem(LEGACY_KEY) : null; } catch { return null; }
}
