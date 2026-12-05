// The comparison list (up to 3 item ids) kept in this browser; /compare/ also keeps it in its URL.
const KEY = 'skilo-compare';
export function compareList(): string[] { try { return JSON.parse(localStorage.getItem(KEY) || '[]').slice(0, 3); } catch { return []; } }
export function setCompareList(ids: string[]) { try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 3))); } catch {} }
