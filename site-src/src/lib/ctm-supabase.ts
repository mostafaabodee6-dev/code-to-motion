// Supabase backend for the static site.
// Replaces the original site's Clerk sign-in and server API:
//  - window.Clerk is a small shim backed by Supabase Auth (email magic link),
//    so the existing Save / My Components / Stack components keep working.
//  - Download counts start at zero and grow with every install command copied
//    from this site (RPC ctm_track_download / ctm_download_counts).
// The publishable key is public by design; the database enforces access (RLS).
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { setLibraryAccount, libraryScope } from './library-storage';

export const SUPABASE_URL = 'https://jymqwpfiecacwzpkjmjc.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_O88OJ8myJEClZWvWmV_R2Q_XrDRrn-S';

const w = (typeof window !== 'undefined' ? window : undefined) as any;

export function sb(): SupabaseClient {
  if (!w) throw new Error('browser only');
  if (!w.__ctmSb) {
    w.__ctmSb = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
    });
  }
  return w.__ctmSb;
}

export function isArabic(): boolean {
  try { return (localStorage.getItem('ctm-lang') ?? 'ar') === 'ar'; } catch { return true; }
}
const t = (ar: string, en: string) => (isArabic() ? ar : en);

// ── Clerk shim ───────────────────────────────────────────────────────────
type Listener = (e: { user: unknown }) => void;
const listeners = new Set<Listener>();

function avatar(name: string): string {
  const ch = (name.trim()[0] ?? '?').toUpperCase().replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="#ff2e9a"/><text x="32" y="42" font-size="28" font-family="sans-serif" text-anchor="middle" fill="#fff">${ch}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function toClerkUser(u: User | null) {
  if (!u) return null;
  const email = u.email ?? '';
  const name = (u.user_metadata?.full_name as string) || email.split('@')[0];
  return {
    id: u.id,
    firstName: name,
    fullName: name,
    imageUrl: (u.user_metadata?.avatar_url as string) || avatar(name),
    primaryEmailAddress: { emailAddress: email },
  };
}

function emit() {
  const clerk = w.Clerk;
  listeners.forEach((fn) => { try { fn({ user: clerk.user }); } catch { /* ignore */ } });
  w.dispatchEvent(new Event('clerk:session'));
}

export function initAuth() {
  if (!w || w.__ctmAuthInit) return;
  w.__ctmAuthInit = true;
  const clerk: any = {
    loaded: false,
    user: null,
    session: null,
    openSignIn: () => openSignInModal(),
    signOut: async () => { await sb().auth.signOut(); },
    addListener: (fn: Listener) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
  w.Clerk = clerk;
  let libraryTimer: ReturnType<typeof setTimeout> | undefined;
  const scheduleLibrary = () => {
    clearTimeout(libraryTimer);
    if (!libraryScope().account) return;
    libraryTimer = setTimeout(() => {
      import('./library-sync').then(m => m.syncLibraryIfChanged()).catch(() => {});
    }, 1200);
  };
  w.addEventListener('skilo-lib', scheduleLibrary);
  const apply = (user: User | null) => {
    setLibraryAccount(user?.id ?? null);
    clerk.user = toClerkUser(user);
    clerk.session = user ? { getToken: async () => 'supabase' } : null;
    clerk.loaded = true;
    emit();
    scheduleLibrary();
  };
  sb().auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
  sb().auth.onAuthStateChange((_e, session) => {
    apply(session?.user ?? null);
    if (session?.user) closeSignInModal();
  });
}

// ── Sign-in modal (email magic link) ─────────────────────────────────────
function closeSignInModal() {
  document.getElementById('ctm-signin')?.remove();
}

export function openSignInModal() {
  if (document.getElementById('ctm-signin')) return;
  const el = document.createElement('div');
  el.id = 'ctm-signin';
  el.setAttribute('dir', isArabic() ? 'rtl' : 'ltr');
  el.innerHTML = `
    <div class="ctm-modal-backdrop" data-close></div>
    <form class="ctm-modal" novalidate>
      <button type="button" class="ctm-modal-x" data-close aria-label="close">×</button>
      <h2 class="ctm-modal-title">${t('تسجيل الدخول', 'Sign in')}</h2>
      <p class="ctm-modal-sub">${t('اكتب إيميلك ويوصلك رابط دخول. ما تحتاج كلمة مرور، ونفس الرابط ينشئ لك حساب لو ما عندك.', "Enter your email and we'll send you a sign-in link. No password; the same link creates an account if you don't have one.")}</p>
      <input type="email" required autocomplete="email" placeholder="name@example.com" class="ctm-modal-input" dir="ltr" />
      <button type="submit" class="ctm-modal-btn">${t('أرسل رابط الدخول', 'Send sign-in link')}</button>
      <p class="ctm-modal-msg" role="status"></p>
    </form>`;
  document.body.appendChild(el);
  const form = el.querySelector('form') as HTMLFormElement;
  const input = el.querySelector('input') as HTMLInputElement;
  const msg = el.querySelector('.ctm-modal-msg') as HTMLElement;
  const btn = el.querySelector('.ctm-modal-btn') as HTMLButtonElement;
  el.querySelectorAll('[data-close]').forEach((x) => x.addEventListener('click', closeSignInModal));
  setTimeout(() => input.focus(), 50);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = input.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.textContent = t('اكتب إيميل صحيح.', 'Enter a valid email.');
      return;
    }
    btn.disabled = true;
    msg.textContent = t('جاري الإرسال…', 'Sending…');
    const { error } = await sb().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.href.split('#')[0] },
    });
    btn.disabled = false;
    msg.textContent = error
      ? t('ما قدرنا نرسل الرابط، جرب بعد شوي.', "Couldn't send the link. Try again shortly.")
      : t('أرسلنا لك رابط الدخول، افتح إيميلك واضغط عليه.', 'Check your email and click the sign-in link.');
  });
}

// ── Download counts ──────────────────────────────────────────────────────
export type Counts = Record<string, { total: number; week: number }>;

export function componentKey(type: string, path: string): string {
  const plural = type.endsWith('s') ? type : `${type}s`;
  return `${plural}/${(path ?? '').replace(/\.(md|json)$/, '').replace(/^\/+|\/+$/g, '')}`;
}

export function getCounts(): Promise<Counts> {
  if (!w) return Promise.resolve({});
  if (!w.__ctmCounts) {
    w.__ctmCounts = sb()
      .rpc('ctm_download_counts')
      .then(({ data, error }: any) => {
        const out: Counts = {};
        if (!error && Array.isArray(data)) {
          for (const r of data) out[r.component_key] = { total: Number(r.total) || 0, week: Number(r.week) || 0 };
        }
        return out;
      })
      .catch(() => ({}));
  }
  return w.__ctmCounts;
}

export function totalDownloads(c: Counts): number {
  return Object.values(c).reduce((s, v) => s + v.total, 0);
}

const FLAG_TYPES: Record<string, string> = {
  agent: 'agents', command: 'commands', mcp: 'mcps', setting: 'settings', hook: 'hooks',
  skill: 'skills', mod: 'mods', loop: 'loops', plugin: 'plugins', template: 'templates', sandbox: 'sandbox',
};

/** Component keys named in an install command: `--skill a/b,c/d --mcp x/y`. */
export function keysFromCommand(text: string): string[] {
  if (!text || !/claude-code-templates|\/plugin install/.test(text)) return [];
  const keys = new Set<string>();
  const re = /--(agent|command|mcp|setting|hook|skill|mod|loop|plugin|template|sandbox)s?(?:=|\s+)([^\s]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    for (const p of m[2].split(',')) {
      const clean = p.replace(/^["']|["']$/g, '').trim();
      if (clean && !clean.startsWith('-')) keys.add(`${FLAG_TYPES[m[1]]}/${clean.replace(/\.(md|json)$/, '')}`);
    }
  }
  const plug = /\/plugin install ([a-z0-9._-]+)@/i.exec(text);
  if (plug) keys.add(`plugins/${plug[1]}`);
  return [...keys];
}

/** Counts each key once per browser per day, so one visitor can't inflate it. */
export async function trackDownloads(keys: string[]) {
  if (!w || keys.length === 0) return;
  const day = new Date().toISOString().slice(0, 10);
  let seen: Record<string, string> = {};
  try { seen = JSON.parse(localStorage.getItem('ctm-dl-seen') || '{}'); } catch { /* ignore */ }
  const fresh = keys.filter((k) => seen[k] !== day).slice(0, 50);
  if (fresh.length === 0) return;
  fresh.forEach((k) => (seen[k] = day));
  try { localStorage.setItem('ctm-dl-seen', JSON.stringify(seen)); } catch { /* ignore */ }
  const { error } = await sb().rpc('ctm_track_download', { p_keys: fresh });
  if (!error) {
    const counts = await getCounts();
    fresh.forEach((k) => {
      const c = (counts[k] ??= { total: 0, week: 0 });
      c.total += 1; c.week += 1;
    });
    w.dispatchEvent(new CustomEvent('ctm:counts', { detail: counts }));
    paintCounts(counts);
  }
}

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

/** Fills every [data-ctm-dl="type/path"] and [data-ctm-total] on the page. */
export function paintCounts(c: Counts) {
  document.querySelectorAll<HTMLElement>('[data-ctm-dl]').forEach((el) => {
    el.textContent = fmt(c[el.dataset.ctmDl!]?.total ?? 0);
  });
  document.querySelectorAll<HTMLElement>('[data-ctm-total]').forEach((el) => {
    el.textContent = fmt(totalDownloads(c));
  });
}

export function initDownloads() {
  if (!w || w.__ctmDlInit) return;
  w.__ctmDlInit = true;
  // Every copy button on the site goes through navigator.clipboard.writeText.
  const clip = navigator.clipboard;
  if (clip?.writeText) {
    const orig = clip.writeText.bind(clip);
    clip.writeText = (text: string) => {
      trackDownloads(keysFromCommand(String(text)));
      return orig(text);
    };
  }
  // Explicit download/copy buttons: <a|button data-ctm-track="type/key"> and data-copy-url.
  document.addEventListener('click', async (e) => {
    const el = (e.target as Element)?.closest?.('[data-ctm-track],[data-copy-url]') as HTMLElement | null;
    if (!el) return;
    if (el.dataset.ctmTrack) trackDownloads([el.dataset.ctmTrack]);
    const url = el.dataset.copyUrl;
    if (url) {
      e.preventDefault();
      try {
        const res = await fetch(new URL(url, location.href).toString());
        const text = await res.text();
        await (clip?.writeText ? clip.writeText.call(clip, text) : Promise.resolve());
        const label = el.innerHTML;
        el.textContent = isArabic() ? 'تم النسخ ✓' : 'Copied ✓';
        setTimeout(() => (el.innerHTML = label), 1600);
      } catch { /* ignore */ }
    }
  });
  // Manual select + copy of a command.
  document.addEventListener('copy', () => {
    trackDownloads(keysFromCommand(String(document.getSelection() ?? '')));
  });
  getCounts().then((c) => {
    paintCounts(c);
    w.dispatchEvent(new CustomEvent('ctm:counts', { detail: c }));
  });
}

// ── Page views (stats for the admin panel) ───────────────────────────────
export function initViews() {
  if (!w || w.__ctmViews) return;
  w.__ctmViews = true;
  try {
    // Count people, not automated browsers: skip webdriver/headless/crawler user agents and pages opened in the background.
    const ua = navigator.userAgent || '';
    if ((navigator as any).webdriver || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|prerender|python|curl|wget|playwright|puppeteer|phantom|google-inspectiontool|gptbot|claude|perplexity|bytespider|facebookexternalhit|semrush|ahrefs/i.test(ua)) return;
    if (document.visibilityState === 'hidden' || window.outerWidth === 0 || !(navigator.languages && navigator.languages.length)) return;
    let v = localStorage.getItem('ctm-visitor');
    if (!v) { v = crypto.randomUUID().replace(/-/g, ''); localStorage.setItem('ctm-visitor', v); }
    const path = location.pathname;
    const seen = JSON.parse(sessionStorage.getItem('ctm-viewed') || '{}');
    if (seen[path] && Date.now() - seen[path] < 24 * 60 * 60 * 1000) return;
    // A person scrolls, taps or types, or at least stays a while; crawlers that run scripts load a page and leave.
    // So the view is sent on the first real interaction, or after 12 seconds with the page in front.
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const;
    let sent = false, timer: any = null;
    const send = () => {
      if (sent) return; sent = true; clearTimeout(timer);
      evs.forEach((e) => removeEventListener(e, send));
      seen[path] = Date.now();
      try { sessionStorage.setItem('ctm-viewed', JSON.stringify(seen)); } catch {}
      sb().rpc('ctm_track_view', { p_path: path, p_visitor: v }).then(() => {}, () => {});
    };
    evs.forEach((e) => addEventListener(e, send, { once: true, passive: true }));
    timer = setTimeout(() => { if (document.visibilityState === 'visible') send(); }, 12000);
  } catch { /* ignore */ }
}

// ── Public numbers, likes, suggestions, newsletter ───────────────────────
export type PublicStats = { visitors: number; views: number; downloads: number; likes: number };
export function getPublicStats(): Promise<PublicStats | null> {
  if (!w) return Promise.resolve(null);
  if (!w.__ctmPub) {
    w.__ctmPub = sb().rpc('ctm_public_stats').then(({ data, error }: any) => (error ? null : (data as PublicStats))).catch(() => null);
  }
  return w.__ctmPub;
}

export async function likeInfo(key: string): Promise<{ count: number; liked: boolean } | null> {
  const { data, error } = await sb().rpc('ctm_like_info', { p_key: key });
  return error ? null : (data as { count: number; liked: boolean });
}
export async function toggleLike(key: string): Promise<{ count: number; liked: boolean } | null> {
  const { data, error } = await sb().rpc('ctm_toggle_like', { p_key: key });
  return error ? null : (data as { count: number; liked: boolean });
}

export async function suggest(title: string, url: string, note: string, email: string): Promise<string | null> {
  const { error } = await sb().rpc('ctm_suggest', { p_title: title, p_url: url, p_note: note, p_email: email });
  return error ? error.message : null;
}

export async function subscribe(email: string): Promise<string | null> {
  const { error } = await sb().from('subscribers').insert({ email: email.trim().toLowerCase(), lang: isArabic() ? 'ar' : 'en' });
  if (!error) return null;
  return /duplicate|unique/i.test(error.message) ? null : error.message;
}

// Searches that found nothing: only the words go to Skilo (no user or IP), once per query per page view.
const missSent = new Set<string>();
export async function logSearchMiss(q: string): Promise<boolean> {
  const v = q.trim().toLowerCase().replace(/\s+/g, ' ');
  // Explicit feedback only; reject likely emails, access tokens, URLs and phone numbers.
  if (v.length < 2 || v.length > 80 || /@|https?:\/\/|\b[a-z0-9_-]{24,}\b|(?:\d[\s-]?){7,}/i.test(v)) return false;
  if (missSent.has(v)) return true;
  try {
    const {error} = await sb().rpc('ctm_log_search_miss', {p_q:v});
    if (error) return false;
    missSent.add(v);
    return true;
  } catch { return false; }
}
