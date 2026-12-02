// لوحة الإدارة — كل العمليات محمية في قاعدة البيانات: غير المشرف ما يقدر يقرأ أو يعدّل حتى لو عدّل الكود
{
const B = window.CTM_BACKEND, sb = B.sb;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = d => new Date(d).toLocaleString('ar-SA-u-nu-latn', {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});

let status = 'pending', subs = [];

// ── الدخول بكلمة مرور (ورابط إيميل لأول مرة أو لو نسيت)
const show2 = id => ['login', 'denied', 'panel', 'setpw'].forEach(x => $('#' + x).hidden = x !== id);
$('#pwForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginMsg').textContent = '…';
  const {error} = await sb.auth.signInWithPassword({email: $('#email').value.trim(), password: $('#pw').value});
  $('#loginMsg').textContent = error ? (error.message.includes('Invalid') ? 'الإيميل أو كلمة المرور غلط' : 'ما قدرت أدخلك: ' + error.message) : '';
});
$('#linkBtn').addEventListener('click', async () => {
  const email = $('#email').value.trim(); if (!email) { $('#loginMsg').textContent = 'اكتب إيميلك فوق أول'; return; }
  const {error} = await sb.auth.signInWithOtp({email, options: {emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true}});
  $('#loginMsg').textContent = error ? 'ما انرسل: ' + error.message : 'أرسلت لك رابط على إيميلك ✓ افتحه من نفس الجهاز.';
});
async function setPassword(p1, p2, msgEl) {
  if (p1 !== p2) { msgEl.textContent = 'الكلمتين مو متطابقتين'; return false; }
  const {error} = await sb.auth.updateUser({password: p1});
  msgEl.textContent = error ? 'ما انحفظت: ' + error.message : 'انحفظت ✓ من الحين تدخل بالإيميل وكلمة المرور.';
  return !error;
}
$('#newPwForm').addEventListener('submit', async e => { e.preventDefault(); if (await setPassword($('#np1').value, $('#np2').value, $('#npMsg'))) setTimeout(() => location.reload(), 1200); });
$('#acctForm').addEventListener('submit', async e => { e.preventDefault(); if (await setPassword($('#ap1').value, $('#ap2').value, $('#apMsg'))) e.target.reset(); });
$('#out').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

async function start(session) {
  if (!session) { show2('login'); $('#out').hidden = true; $('#me').textContent = ''; return; }
  $('#me').textContent = session.user.email; $('#out').hidden = false;
  const {data: ok} = await sb.rpc('is_admin');
  if (!ok) { show2('denied'); return; }
  show2('panel'); loadWorks(); loadSubs(); loadNext(); counts(); loadStats(); loadSugg(); loadReview(); loadSubm(); loadPost();
}
sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') { show2('setpw'); return; } start(session); });

// ── التبويبات
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { document.querySelectorAll('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); document.querySelectorAll('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== b.dataset.tab); }
  if (b.dataset.status) { status = b.dataset.status; document.querySelectorAll('#seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); loadWorks(); }
  if (b.dataset.act) act(b);
  if (b.dataset.delsub) delSub(b);
});

async function counts() {
  const p = await sb.from('submissions').select('id', {count: 'exact', head: true}).eq('status', 'pending');
  $('#cPending').textContent = p.count ? p.count : '';
}

// ── الأعمال
async function loadWorks() {
  const box = $('#works'); box.innerHTML = '<div class="empty">أحمّل…</div>';
  const {data, error} = await sb.from('submissions').select('*').eq('status', status).order('created_at', {ascending: false});
  if (error) { box.innerHTML = `<div class="empty">ما قدرت أحمّل: ${esc(error.message)}</div>`; return; }
  if (!data.length) { box.innerHTML = `<div class="empty">${status === 'pending' ? 'ما فيه أعمال تنتظر المراجعة 🎉' : 'ما فيه شي هنا'}</div>`; return; }
  const urls = await B.signedUrls(data.map(w => w.video_path));
  box.innerHTML = data.map(w => {
    const url = urls[w.video_path] || '', link = /^https:\/\//.test(w.link || '') ? w.link : '';
    return `<article class="work">${url ? `<video src="${esc(url)}" controls playsinline preload="metadata"></video>` : '<div class="ph">بدون فيديو</div>'}
      <div class="in"><span class="badge ${w.status}">${{pending: 'تنتظر', approved: 'معتمد', rejected: 'مرفوض'}[w.status]}</span>
      <h3>${esc(w.title)}</h3><div class="mute">${esc(w.name)} · ${fmt(w.created_at)}</div>
      ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">فتح المنشور ↗</a>` : ''}
      <div class="acts">
        ${w.status !== 'approved' ? `<button class="btn ok sm" data-act="approve" data-id="${w.id}">اعتماد ✓</button>` : `<button class="btn sm" data-act="hide" data-id="${w.id}">إخفاء من المعرض</button>`}
        ${w.status === 'pending' ? `<button class="btn sm" data-act="reject" data-id="${w.id}">رفض</button>` : ''}
        <button class="btn bad sm" data-act="delete" data-id="${w.id}" data-path="${esc(w.video_path || '')}">حذف نهائي</button>
      </div></div></article>`;
  }).join('');
}
async function act(b) {
  const id = b.dataset.id, a = b.dataset.act;
  if (a === 'delete' && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟ اضغط مرة ثانية'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'حذف نهائي'; }, 4000); return; }
  b.disabled = true;
  let error;
  if (a === 'delete') {
    if (b.dataset.path) await sb.storage.from(B.BUCKET).remove([b.dataset.path]);
    ({error} = await sb.from('submissions').delete().eq('id', id));
  } else {
    const st = {approve: 'approved', reject: 'rejected', hide: 'pending'}[a];
    ({error} = await sb.from('submissions').update({status: st}).eq('id', id));
  }
  if (error) { alertMsg(error.message); b.disabled = false; return; }
  loadWorks(); counts();
}
function alertMsg(m) { const el = document.createElement('p'); el.className = 'msg'; el.textContent = 'صار خطأ: ' + m; $('#works').prepend(el); }

// ── المشتركين
async function loadSubs() {
  const {data, error} = await sb.from('subscribers').select('id,email,lang,created_at').order('created_at', {ascending: false});
  if (error) { $('#subs').innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }
  subs = data;
  $('#cSubs').textContent = subs.length || ''; $('#subsCount').textContent = `عدد المشتركين: ${subs.length}`;
  $('#subs').innerHTML = subs.length ? `<table><thead><tr><th>الإيميل</th><th>اللغة</th><th>التاريخ</th><th></th></tr></thead><tbody>${subs.map(s => `<tr><td class="mono">${esc(s.email)}</td><td>${s.lang === 'en' ? 'EN' : 'ع'}</td><td>${fmt(s.created_at)}</td><td><button class="btn bad sm" data-delsub="${s.id}">حذف</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه مشتركين للحين</div>';
}
async function delSub(b) {
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'متأكد؟'; return; }
  await sb.from('subscribers').delete().eq('id', b.dataset.delsub); loadSubs();
}
$('#copyEmails').addEventListener('click', async () => { try { await navigator.clipboard.writeText(subs.map(s => s.email).join(', ')); $('#subsCount').textContent = 'تم النسخ ✓'; } catch (e) {} });
$('#csv').addEventListener('click', () => {
  const rows = [['email', 'lang', 'created_at'], ...subs.map(s => [s.email, s.lang, s.created_at])].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.join('\n')], {type: 'text/csv'})); a.download = 'subscribers.csv'; a.click();
});

// ── الورشة الجاية
const toLocal = iso => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
async function loadNext() {
  const d = await B.getSettings().catch(() => null); if (!d) return;
  $('#nTitle').value = d.next_title || ''; $('#nLink').value = d.next_link || ''; $('#nDate').value = toLocal(d.next_date);
}
async function saveNext(clear) {
  const link = $('#nLink').value.trim();
  if (link && !/^https:\/\//.test(link)) { $('#nMsg').textContent = 'الرابط لازم يبدأ بـ https://'; return; }
  const next_date = clear || !$('#nDate').value ? null : new Date($('#nDate').value).toISOString();
  const {error} = await sb.from('site_settings').update({next_title: $('#nTitle').value.trim() || null, next_date, next_link: link || null, updated_at: new Date().toISOString()}).eq('id', 1);
  $('#nMsg').textContent = error ? 'ما انحفظ: ' + error.message : 'انحفظ ✓ يظهر في الموقع على طول.';
  if (clear && !error) $('#nDate').value = '';
}
$('#nextForm').addEventListener('submit', e => { e.preventDefault(); saveNext(false); });
$('#nClear').addEventListener('click', () => saveNext(true));
}


// ── إحصائيات Skilo (الصفحة الرئيسية الجديدة)
async function loadStats() {
  const box = $('#stats');
  const {data, error} = await sb.rpc('ctm_view_stats');
  if (error || !data) { box.innerHTML = '<div class="empty">ما قدرنا نجيب الإحصائيات</div>'; return; }
  const n = x => Number(x || 0).toLocaleString('en-US');
  const card = (label, v) => `<div class="card" style="padding:14px 16px;min-width:130px"><div style="font-size:12px;opacity:.7">${label}</div><div style="font-size:24px;font-weight:700">${n(v)}</div></div>`;
  const max = Math.max(1, ...data.daily.map(d => d.views));
  box.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px">
      ${card('كل الزيارات', data.total)}${card('اليوم', data.today)}${card('آخر 7 أيام', data.week)}
      ${card('زوار مختلفين (7 أيام)', data.week_visitors)}${card('زوار مختلفين (الكل)', data.visitors)}${card('نسخ أوامر التثبيت', data.downloads)}
    </div>
    <h4 style="margin:10px 0 6px">آخر 14 يوم</h4>
    <div style="display:flex;align-items:flex-end;gap:4px;height:90px;direction:ltr">
      ${data.daily.map(d => `<div title="${esc(d.day)}: ${n(d.views)}" style="flex:1;background:linear-gradient(#ff2e9a,#7b2cff);border-radius:4px 4px 0 0;height:${Math.max(4, d.views / max * 90)}px"></div>`).join('') || '<div class="empty">ما فيه زيارات للحين</div>'}
    </div>
    <h4 style="margin:16px 0 6px">أكثر الصفحات زيارة (30 يوم)</h4>
    ${data.top_pages.length ? `<table><thead><tr><th>الصفحة</th><th>الزيارات</th></tr></thead><tbody>${data.top_pages.map(r => `<tr><td class="mono" dir="ltr">${esc(r.path.replace('/code-to-motion', '') || '/')}</td><td>${n(r.views)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه بيانات للحين</div>'}
    <h4 style="margin:16px 0 6px">أكثر المكونات تحميلًا</h4>
    ${data.top_downloads.length ? `<table><thead><tr><th>المكون</th><th>التحميلات</th></tr></thead><tbody>${data.top_downloads.map(r => `<tr><td class="mono" dir="ltr">${esc(r.key)}</td><td>${n(r.n)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه تحميلات للحين</div>'}
    <h4 style="margin:16px 0 6px">كلمات بحثوا عنها وما لقوا شي (30 يوم)</h4>
    <div id="misses"><div class="empty">جاري التحميل…</div></div>`;
  const m = await sb.rpc('ctm_search_misses_top', {p_days: 30});
  const mb = $('#misses');
  if (m.error) { mb.innerHTML = '<div class="empty">ما قدرنا نجيبها</div>'; return; }
  mb.innerHTML = (m.data || []).length
    ? `<p class="mute" style="margin:0 0 6px">نحفظ الكلمات بس، بدون أي بيانات عن الزائر. كل كلمة هنا فرصة: محتوى ناقص أو مرادف نضيفه للبحث.</p><table><thead><tr><th>الكلمة</th><th>عدد المرات</th><th>آخر يوم</th></tr></thead><tbody>${m.data.map(r => `<tr><td dir="auto">${esc(r.q)}</td><td>${n(r.n)}</td><td class="mono">${esc(r.last_day)}</td></tr>`).join('')}</tbody></table>`
    : '<div class="empty">ما فيه للحين</div>';
}
document.addEventListener('click', e => { if (e.target.closest('#statsReload')) loadStats(); });


// ── اقتراحات Skilo
async function loadSugg() {
  const box = $('#sugg');
  const {data, error} = await sb.from('ctm_suggestions').select('id,title,url,note,email,status,created_at').order('created_at', {ascending: false}).limit(200);
  if (error) { box.innerHTML = '<div class="empty">ما قدرنا نجيب الاقتراحات</div>'; return; }
  const fresh = data.filter(s => s.status === 'new').length;
  $('#cSugg').textContent = fresh ? ` ${fresh}` : '';
  const label = {new: 'جديد', done: 'تمت إضافته', rejected: 'مرفوض'};
  box.innerHTML = data.length ? `<table><thead><tr><th>الاقتراح</th><th>الرابط</th><th>ملاحظة</th><th>الإيميل</th><th>الحالة</th><th></th></tr></thead><tbody>${data.map(s => `<tr>
    <td><b>${esc(s.title)}</b><br><small>${fmt(s.created_at)}</small></td>
    <td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(s.url.replace(/^https?:\/\//, '').slice(0, 40))}</a>` : '—'}</td>
    <td>${esc(s.note || '—')}</td><td class="mono">${esc(s.email || '—')}</td><td>${label[s.status] || s.status}</td>
    <td style="white-space:nowrap"><button class="btn sm" data-sugg="${s.id}" data-st="done">تمت</button> <button class="btn sm" data-sugg="${s.id}" data-st="rejected">رفض</button> <button class="btn bad sm" data-sugg="${s.id}" data-st="delete">حذف</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه اقتراحات للحين</div>';
}
document.addEventListener('click', async e => {
  if (e.target.closest('#suggReload')) return loadSugg();
  const b = e.target.closest('[data-sugg]'); if (!b) return;
  b.disabled = true;
  const q = b.dataset.st === 'delete'
    ? sb.from('ctm_suggestions').delete().eq('id', b.dataset.sugg)
    : sb.from('ctm_suggestions').update({status: b.dataset.st}).eq('id', b.dataset.sugg);
  const {error} = await q;
  if (error) alertMsg(error.message);
  loadSugg();
});

// ── سكلات مرفوعة (ctm_skill_submissions: القراءة والتعديل للمشرف فقط عبر RLS)
async function loadSubm() {
  const box = $('#subm');
  const {data, error} = await sb.from('ctm_skill_submissions').select('id,url,note,email,status,reason,created_at,decided_at').order('created_at', {ascending: false}).limit(200);
  if (error) { box.innerHTML = '<div class="empty">ما قدرنا نجيبها</div>'; return; }
  const fresh = data.filter(s => s.status === 'pending').length;
  $('#cSubm').textContent = fresh ? ` ${fresh}` : '';
  const label = {pending: 'بانتظارك', approved: 'مقبول', rejected: 'مرفوض'};
  box.innerHTML = data.length ? `<table><thead><tr><th>الرابط</th><th>ملاحظة</th><th>الإيميل</th><th>الحالة</th><th></th></tr></thead><tbody>${data.map(s => `<tr>
    <td><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${esc(s.url.replace('https://github.com/', ''))}</a><br><small>${fmt(s.created_at)}</small></td>
    <td>${esc(s.note || '—')}</td><td class="mono">${esc(s.email || '—')}</td><td>${label[s.status] || s.status}${s.reason ? `<br><small>${esc(s.reason)}</small>` : ''}</td>
    <td style="white-space:nowrap"><button class="btn sm" data-subm="${s.id}" data-st="approved">اقبل</button> <button class="btn sm" data-subm="${s.id}" data-st="rejected">ارفض</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه للحين</div>';
}
document.addEventListener('click', async e => {
  if (e.target.closest('#submReload')) return loadSubm();
  const b = e.target.closest('[data-subm]'); if (!b) return;
  const reason = b.dataset.st === 'rejected' ? (prompt('سبب الرفض (اختياري، يوصله إذا ترك إيميل):') || null) : null;
  b.disabled = true;
  const {error} = await sb.from('ctm_skill_submissions').update({status: b.dataset.st, reason, decided_at: new Date().toISOString()}).eq('id', b.dataset.subm);
  if (error) alertMsg(error.message);
  loadSubm();
});

// ── منشور الأسبوع: مسودة من /hub/new.json (أرقام حقيقية من آخر أسبوع)
async function loadPost() {
  const box = $('#post');
  try {
    const r = await fetch('/hub/new.json', {cache: 'no-store'}); const d = await r.json();
    const w = (d.weeks || [])[0]; if (!w) { box.innerHTML = '<div class="empty">ما فيه بيانات أسبوع للحين</div>'; return; }
    const added = w.added || 0, top = (w.top || []).slice(0, 3);
    const names = top.map(x => '• ' + (x.n || x.id)).join('\n');
    const first = added > 5000;   // the first recorded week lists the whole catalog as new
    if (first) { box.innerHTML = '<div class="empty">هذا أول أسبوع مسجل، فكل الكتالوج محسوب «جديد». المسودة تطلع صح من الأسبوع الجاي.</div>'; return; }
    const ar = `جديد Skilo هالأسبوع 👇\nأضفنا ${added.toLocaleString('en-US')} عنصر جديد (سكلات وبرومبتات ووكلاء و MCP)، كلها فيها الترخيص والأدوات اللي تشتغل معها.\n\nأبرزها:\n${names}\n\nالقائمة كاملة: https://skilo.site/new/`;
    const en = `New on Skilo this week 👇\n${added.toLocaleString('en-US')} new skills, prompts, agents and MCP servers, each with its license and the tools it works with.\n\nHighlights:\n${names}\n\nFull list: https://skilo.site/new/`;
    box.innerHTML = `<p class="mute">أسبوع ${esc(w.week || '')}</p>
      <label>عربي (${ar.length} حرف)<textarea class="f" rows="9" style="width:100%" dir="rtl">${esc(ar)}</textarea></label>
      <label>English (${en.length} chars)<textarea class="f" rows="9" style="width:100%" dir="ltr">${esc(en)}</textarea></label>
      <p class="mute">حد X هو 280 حرف للحسابات العادية؛ قصّر لو احتجت.</p>`;
  } catch { box.innerHTML = '<div class="empty">ما قدرنا نجيب new.json</div>'; }
}
document.addEventListener('click', e => { if (e.target.closest('#postReload')) loadPost(); });

// ── مراجعة عناصر Skilo Hub
// القرارات تنحفظ في Supabase (ctm_hub_decisions، الكتابة للمشرفين فقط عبر RLS) وتنطبق في كل مزامنة يومية.
// كل تغيير ينكتب في سجل القرارات (ctm_hub_decision_log) عن طريق trigger.
const HUB_CATS = {'video-motion': 'الفيديو والموشن', design: 'التصميم والإبداع', ai: 'الذكاء الاصطناعي', data: 'البيانات والتحليل', security: 'الأمان والجودة', automation: 'الأتمتة والنشر', business: 'الأعمال والتسويق', productivity: 'الإنتاجية والمستندات', education: 'التعليم والأبحاث', development: 'البرمجة والتطوير'};
const ACT = {approve: 'اعتُمد', reject: 'مرفوض', hide: 'مخفي', category: 'تصنيف', pending: 'رجع للمراجعة'};
const COMPAT_ST = ['native', 'compatible', 'adapt', 'experimental', 'unsupported', 'unknown'];
let reviewItems = [], reviewDec = {}, reviewPage = 0, reviewV2 = true, reviewSel = new Set(), reviewTools = [];
async function loadReview() {
  const box = $('#review');
  try {
    const [r, meta] = await Promise.all([fetch('hub/review.json').then(x => x.json()), fetch('hub/meta.json').then(x => x.json())]);
    reviewItems = r; reviewTools = (meta.tools || []).map(t => t.id);
    let d = await sb.from('ctm_hub_decisions').select('item_id,action,category,tags,compat,license_checked,note,updated_at');
    if (d.error) { reviewV2 = false; d = await sb.from('ctm_hub_decisions').select('item_id,action,category,note,updated_at'); }
    reviewDec = Object.fromEntries((d.data || []).map(x => [x.item_id, x]));
    const srcs = [...new Set(r.map(i => i.source))].sort();
    const types = [...new Set(r.map(i => i.type))].sort();
    $('#revSrc').innerHTML = '<option value="">كل المصادر</option>' + srcs.map(x => `<option>${esc(x)}</option>`).join('');
    $('#revType').innerHTML = '<option value="">كل الأنواع</option>' + types.map(x => `<option>${esc(x)}</option>`).join('');
  } catch { box.innerHTML = '<div class="empty">ما قدرنا نجيب قائمة المراجعة</div>'; return; }
  reviewSel.clear(); renderReview();
}
function reviewList() {
  const f = $('#revFilter').value, q = $('#revQ').value.trim().toLowerCase(), src = $('#revSrc').value, typ = $('#revType').value;
  return reviewItems.filter(i => {
    const d = reviewDec[i.id];
    if (src && i.source !== src) return false;
    if (typ && i.type !== typ) return false;
    if (q && !(i.title + ' ' + i.id + ' ' + (i.d || '')).toLowerCase().includes(q)) return false;
    if (!f) return !d || d.action === 'pending';
    if (f === 'done') return d && d.action !== 'pending';
    if (d && d.action !== 'pending') return false;
    if (f === 'caution') return i.why.some(w => w !== 'no category' && w !== 'license unknown');
    if (/^p[0-3]$/.test(f)) return (i.p ?? 3) === Number(f[1]);
    return i.why.some(w => w.includes(f));
  });
}
function renderReview() {
  const box = $('#review'), list = reviewList();
  const open = reviewItems.filter(i => !reviewDec[i.id] || reviewDec[i.id].action === 'pending').length;
  $('#cReview').textContent = open ? ` ${open}` : '';
  const page = list.slice(reviewPage * 40, reviewPage * 40 + 40);
  const catOpts = sel => '<option value="">صنّفه…</option>' + Object.entries(HUB_CATS).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${v}</option>`).join('');
  // triage summary: what is open, by priority and by source (click to filter)
  const openItems = reviewItems.filter(i => !reviewDec[i.id] || reviewDec[i.id].action === 'pending');
  const P = ['تنبيه أمان', 'ترخيص غير معروف (رسمي)', 'ترخيص غير معروف (مجتمعي)', 'بدون تصنيف فقط'];
  const byP = [0, 1, 2, 3].map(k => openItems.filter(i => (i.p ?? 3) === k).length);
  const bySrc = Object.entries(openItems.reduce((a, i) => (a[i.source] = (a[i.source] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const triage = `<div class="bar" style="flex-wrap:wrap;gap:6px">${byP.map((n, k) => n ? `<button class="btn sm" data-revp="${k}" type="button">${P[k]}: ${n}</button>` : '').join('')}
    <span style="opacity:.7">· أكثر المصادر:</span> ${bySrc.map(([s, n]) => `<button class="btn sm" data-revsrc="${esc(s)}" type="button">${esc(s)}: ${n}</button>`).join('')}</div>`;
  box.innerHTML = triage + `<p class="msg">${list.length} عنصر · القرارات تنطبق في المزامنة الجاية (يوميًا) أو لما تشغلها من GitHub Actions.${reviewV2 ? '' : ' <b>نسخة قاعدة البيانات قديمة: شغّل site-src/supabase-hub-review-v2.sql لتفعيل الوسوم والتوافق والسجل.</b>'}</p>
  <div class="bar"><label><input type="checkbox" id="revAll"> تحديد الصفحة</label> <span id="revSelN">${reviewSel.size} محدد</span>
    <select class="f" id="revBulkCat" style="max-width:160px">${catOpts('')}</select>
    <button class="btn sm" data-bulk="approve" type="button">اعتمد المحدد</button>
    <button class="btn sm" data-bulk="category" type="button">صنّف المحدد</button>
    <button class="btn bad sm" data-bulk="reject" type="button">ارفض المحدد</button>
    <button class="btn bad sm" data-bulk="hide" type="button">أخفِ المحدد</button></div>` +
  (page.length ? `<table><thead><tr><th></th><th>العنصر</th><th>السبب</th><th>القرار</th></tr></thead><tbody>${page.map(i => {
    const d = reviewDec[i.id]; const decided = d && d.action !== 'pending';
    return `<tr><td><input type="checkbox" data-revsel="${esc(i.id)}" ${reviewSel.has(i.id) ? 'checked' : ''} aria-label="تحديد"></td>
    <td><a href="i/${encodeURIComponent(i.id)}/" target="_blank" rel="noopener"><b>${esc(i.title)}</b></a><br><small>${esc(i.type)} · المصدر ${esc(i.source)} · ${esc(i.lic || '')}${i.decl ? ' (مكتوب في الملف: ' + esc(i.decl) + ')' : ''} · ${esc(i.d || '')}</small><br>
      <a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" dir="ltr"><small>الملف الأصلي</small></a></td>
    <td>${i.why.map(esc).join('<br>')}</td>
    <td>${decided ? `<small>${ACT[d.action] || esc(d.action)}${d.category ? ': ' + esc(HUB_CATS[d.category] || d.category) : ''}${d.tags && d.tags.length ? ' · ' + d.tags.map(esc).join('، ') : ''}${d.license_checked ? ' · الترخيص مراجع' : ''}</small><br>
        <button class="btn sm" data-rev="${esc(i.id)}" data-ract="pending">أرجعه للمراجعة</button> <button class="btn sm" data-rev="${esc(i.id)}" data-ract="undo">احذف القرار</button>` : `
      <select class="f" data-revcat="${esc(i.id)}" style="max-width:150px">${catOpts(i.c)}</select>
      ${reviewV2 ? `<input class="f" data-revtags="${esc(i.id)}" placeholder="وسوم: react, video" value="${esc((i.tags || []).join(', '))}" style="max-width:180px" dir="ltr">
      <select class="f" data-revtool="${esc(i.id)}" style="max-width:120px"><option value="">التوافق…</option>${reviewTools.map(t => `<option>${t}</option>`).join('')}</select>
      <select class="f" data-revst="${esc(i.id)}" style="max-width:110px">${COMPAT_ST.map(x => `<option>${x}</option>`).join('')}</select>
      <label><input type="checkbox" data-revlic="${esc(i.id)}"> الترخيص مراجع</label>` : ''}
      <input class="f" data-revnote="${esc(i.id)}" placeholder="ملاحظة (اختياري)" maxlength="300" style="max-width:200px"><br>
      <button class="btn sm" data-rev="${esc(i.id)}" data-ract="approve">اعتمد</button> <button class="btn bad sm" data-rev="${esc(i.id)}" data-ract="reject">ارفض</button> <button class="btn bad sm" data-rev="${esc(i.id)}" data-ract="hide">أخفِ</button>`}</td></tr>`;
  }).join('')}</tbody></table>` : '<div class="empty">ما فيه عناصر هنا</div>') +
  `<div class="bar">${reviewPage > 0 ? '<button class="btn sm" data-rpage="-1">السابق</button>' : ''}${(reviewPage + 1) * 40 < list.length ? '<button class="btn sm" data-rpage="1">التالي</button>' : ''}</div>`;
}
function decisionFor(id, action) {
  const row = {item_id: id, action, updated_at: new Date().toISOString()};
  const v = sel => document.querySelector(sel);
  const cat = v(`[data-revcat="${CSS.escape(id)}"]`)?.value;
  row.category = cat || (reviewItems.find(i => i.id === id) || {}).c || null;
  const note = v(`[data-revnote="${CSS.escape(id)}"]`)?.value.trim(); if (note) row.note = note.slice(0, 300);
  if (reviewV2) {
    const tags = v(`[data-revtags="${CSS.escape(id)}"]`)?.value; if (tags !== undefined) row.tags = tags.split(/[,،]/).map(t => t.trim().toLowerCase()).filter(Boolean).slice(0, 12);
    const tool = v(`[data-revtool="${CSS.escape(id)}"]`)?.value, st = v(`[data-revst="${CSS.escape(id)}"]`)?.value;
    if (tool && st) row.compat = {[tool]: st};
    if (v(`[data-revlic="${CSS.escape(id)}"]`)?.checked) row.license_checked = true;
  }
  if (action === 'reject' || action === 'hide' || action === 'pending') { delete row.tags; delete row.compat; }
  return row;
}
async function saveDecisions(rows) {
  const {error} = await sb.from('ctm_hub_decisions').upsert(rows);
  if (error) { alertMsg(error.message); return false; }
  rows.forEach(r => { reviewDec[r.item_id] = r; });
  return true;
}
document.addEventListener('click', async e => {
  if (e.target.closest('#reviewReload')) return loadReview();
  if (e.target.closest('#reviewLogBtn')) return loadReviewLog();
  const rp = e.target.closest('[data-revp]'); if (rp) { $('#revFilter').value = 'p' + rp.dataset.revp; reviewPage = 0; return renderReview(); }
  const rs = e.target.closest('[data-revsrc]'); if (rs) { $('#revSrc').value = rs.dataset.revsrc; reviewPage = 0; return renderReview(); }
  const pg = e.target.closest('[data-rpage]'); if (pg) { reviewPage += Number(pg.dataset.rpage); return renderReview(); }
  const bulk = e.target.closest('[data-bulk]');
  if (bulk) {
    if (!reviewSel.size) return alertMsg('حدد عناصر أول');
    const act = bulk.dataset.bulk, cat = $('#revBulkCat').value;
    if (act === 'category' && !cat) return alertMsg('اختر التصنيف أول');
    if (act === 'approve') {
      // risky items are approved one by one after reading the file; never in bulk
      const risky = [...reviewSel].filter(id => (reviewItems.find(i => i.id === id) || {}).p === 0);
      if (risky.length) return alertMsg(`${risky.length} من المحدد فيها تنبيه أمان. افتح كل واحد واقرأ الملف واعتمده لحاله.`);
      const unk = [...reviewSel].filter(id => ((reviewItems.find(i => i.id === id) || {}).why || []).includes('license unknown')).length;
      if (unk && !confirm(`${unk} عنصر ترخيصه غير معروف. الاعتماد ما ينسخ محتواها، تبقى رابط للمصدر فقط. تكمل؟`)) return;
    }
    if ((act === 'reject' || act === 'hide') && !confirm(`${act === 'reject' ? 'رفض' : 'إخفاء'} ${reviewSel.size} عنصر؟`)) return;
    const now = new Date().toISOString();
    const rows = [...reviewSel].map(id => ({item_id: id, action: act, category: act === 'category' ? cat : ((reviewItems.find(i => i.id === id) || {}).c || null), updated_at: now}));
    bulk.disabled = true;
    for (let k = 0; k < rows.length; k += 200) if (!await saveDecisions(rows.slice(k, k + 200))) break;
    bulk.disabled = false; reviewSel.clear(); return renderReview();
  }
  const b = e.target.closest('[data-rev]'); if (!b) return;
  b.disabled = true;
  const id = b.dataset.rev;
  if (b.dataset.ract === 'undo') {
    const {error} = await sb.from('ctm_hub_decisions').delete().eq('item_id', id);
    if (error) { alertMsg(error.message); b.disabled = false; return; }
    delete reviewDec[id]; return renderReview();
  }
  if (!await saveDecisions([decisionFor(id, b.dataset.ract)])) { b.disabled = false; return; }
  renderReview();
});
document.addEventListener('change', async e => {
  const s = e.target.closest('[data-revsel]');
  if (s) { s.checked ? reviewSel.add(s.dataset.revsel) : reviewSel.delete(s.dataset.revsel); $('#revSelN').textContent = `${reviewSel.size} محدد`; return; }
  if (e.target.closest('#revAll')) {
    const on = e.target.checked;
    document.querySelectorAll('[data-revsel]').forEach(c => { c.checked = on; on ? reviewSel.add(c.dataset.revsel) : reviewSel.delete(c.dataset.revsel); });
    $('#revSelN').textContent = `${reviewSel.size} محدد`; return;
  }
  const c = e.target.closest('[data-revcat]');
  if (c && c.value) { if (await saveDecisions([decisionFor(c.dataset.revcat, 'category')])) renderReview(); return; }
  if (e.target.closest('#revFilter, #revSrc, #revType')) { reviewPage = 0; renderReview(); }
});
document.addEventListener('input', e => { if (e.target.closest('#revQ')) { reviewPage = 0; renderReview(); } });
async function loadReviewLog() {
  const box = $('#reviewLog');
  const {data, error} = await sb.from('ctm_hub_decision_log').select('item_id,op,action,data,at').order('at', {ascending: false}).limit(200);
  if (error) { box.innerHTML = '<div class="empty">السجل غير مفعل بعد. شغّل site-src/supabase-hub-review-v2.sql في Supabase.</div>'; return; }
  box.innerHTML = data.length ? `<table><thead><tr><th>الوقت</th><th>العنصر</th><th>العملية</th><th>القرار</th></tr></thead><tbody>${data.map(r => `<tr><td dir="ltr"><small>${esc(new Date(r.at).toISOString().slice(0, 16).replace('T', ' '))}</small></td><td><a href="i/${encodeURIComponent(r.item_id)}/" target="_blank" rel="noopener">${esc(r.item_id)}</a></td><td>${esc(r.op)}</td><td>${esc(ACT[r.action] || r.action || '')}${r.data && r.data.category ? ': ' + esc(HUB_CATS[r.data.category] || r.data.category) : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه قرارات مسجلة</div>';
}
