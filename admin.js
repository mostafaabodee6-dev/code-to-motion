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
  show2('panel'); loadWorks(); loadSubs(); loadNext(); counts(); loadStats(); loadSugg(); loadReview();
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
    ${data.top_downloads.length ? `<table><thead><tr><th>المكون</th><th>التحميلات</th></tr></thead><tbody>${data.top_downloads.map(r => `<tr><td class="mono" dir="ltr">${esc(r.key)}</td><td>${n(r.n)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">ما فيه تحميلات للحين</div>'}`;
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

// ── مراجعة عناصر Skilo Hub (تصنيف غير واضح، ترخيص غير معروف، أو يحتاج حذر)
const HUB_CATS = {'video-motion': 'الفيديو والموشن', design: 'التصميم والإبداع', ai: 'الذكاء الاصطناعي', data: 'البيانات والتحليل', security: 'الأمان والجودة', automation: 'الأتمتة والنشر', business: 'الأعمال والتسويق', productivity: 'الإنتاجية والمستندات', education: 'التعليم والأبحاث', development: 'البرمجة والتطوير'};
let reviewItems = [], reviewDec = {}, reviewPage = 0;
async function loadReview() {
  const box = $('#review');
  try {
    const [r, d] = await Promise.all([fetch('hub/review.json').then(x => x.json()), sb.from('ctm_hub_decisions').select('item_id,action,category,updated_at')]);
    reviewItems = r; reviewDec = Object.fromEntries((d.data || []).map(x => [x.item_id, x]));
  } catch { box.innerHTML = '<div class="empty">ما قدرنا نجيب قائمة المراجعة</div>'; return; }
  renderReview();
}
function renderReview() {
  const box = $('#review'), f = $('#revFilter').value, q = $('#revQ').value.trim().toLowerCase();
  const list = reviewItems.filter(i => (!f || (f === 'done' ? reviewDec[i.id] : !reviewDec[i.id] && (f === 'caution' ? i.why.some(w => w !== 'no category' && w !== 'license unknown') : i.why.some(w => w.includes(f))))) && (!q || (i.title + ' ' + i.id).toLowerCase().includes(q)));
  const open = reviewItems.filter(i => !reviewDec[i.id]).length;
  $('#cReview').textContent = open ? ` ${open}` : '';
  const page = list.slice(reviewPage * 40, reviewPage * 40 + 40);
  const act = {approve: 'اعتُمد', hide: 'مخفي', category: 'تصنيف'};
  box.innerHTML = `<p class="msg">${list.length} عنصر · القرارات تنطبق في المزامنة الجاية (يوميًا) أو لما تشغلها يدويًا من GitHub Actions.</p>` + (page.length ? `<table><thead><tr><th>العنصر</th><th>السبب</th><th>القرار</th></tr></thead><tbody>${page.map(i => {
    const d = reviewDec[i.id];
    const link = i.p ? `i/${encodeURIComponent(i.id)}/` : `item/?id=${encodeURIComponent(i.id)}&h=${i.h}`;
    return `<tr><td><a href="${link}" target="_blank" rel="noopener"><b>${esc(i.title)}</b></a><br><small>${esc(i.type)} · ${esc(i.source)} · ${esc(i.d || '')}</small><br><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" dir="ltr"><small>المصدر</small></a></td>
    <td>${i.why.map(esc).join('<br>')}</td>
    <td style="white-space:nowrap">${d ? `<small>${act[d.action]}${d.category ? ': ' + esc(HUB_CATS[d.category] || d.category) : ''}</small> <button class="btn sm" data-rev="${esc(i.id)}" data-ract="undo">تراجع</button>` : `
      <select class="f" data-revcat="${esc(i.id)}" style="max-width:150px"><option value="">صنّفه…</option>${Object.entries(HUB_CATS).map(([k, v]) => `<option value="${k}" ${i.c === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="btn sm" data-rev="${esc(i.id)}" data-ract="approve">اعتمد</button> <button class="btn bad sm" data-rev="${esc(i.id)}" data-ract="hide">أخفِ</button>`}</td></tr>`;
  }).join('')}</tbody></table>` : '<div class="empty">ما فيه عناصر هنا</div>') +
  `<div class="bar">${reviewPage > 0 ? '<button class="btn sm" data-rpage="-1">السابق</button>' : ''}${(reviewPage + 1) * 40 < list.length ? '<button class="btn sm" data-rpage="1">التالي</button>' : ''}</div>`;
}
document.addEventListener('click', async e => {
  if (e.target.closest('#reviewReload')) return loadReview();
  const pg = e.target.closest('[data-rpage]'); if (pg) { reviewPage += Number(pg.dataset.rpage); return renderReview(); }
  const b = e.target.closest('[data-rev]'); if (!b) return;
  b.disabled = true;
  const id = b.dataset.rev;
  const {error} = b.dataset.ract === 'undo'
    ? await sb.from('ctm_hub_decisions').delete().eq('item_id', id)
    : await sb.from('ctm_hub_decisions').upsert({item_id: id, action: b.dataset.ract, category: null, updated_at: new Date().toISOString()});
  if (error) { alertMsg(error.message); b.disabled = false; return; }
  if (b.dataset.ract === 'undo') delete reviewDec[id]; else reviewDec[id] = {item_id: id, action: b.dataset.ract};
  renderReview();
});
document.addEventListener('change', async e => {
  const s = e.target.closest('[data-revcat]');
  if (s && s.value) {
    const id = s.dataset.revcat;
    const {error} = await sb.from('ctm_hub_decisions').upsert({item_id: id, action: 'category', category: s.value, updated_at: new Date().toISOString()});
    if (error) return alertMsg(error.message);
    reviewDec[id] = {item_id: id, action: 'category', category: s.value}; renderReview();
  }
  if (e.target.closest('#revFilter')) { reviewPage = 0; renderReview(); }
});
document.addEventListener('input', e => { if (e.target.closest('#revQ')) { reviewPage = 0; renderReview(); } });
