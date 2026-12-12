import { initPlan, renderPlan } from './connect-plan';
const ar = () => document.documentElement.lang === 'ar';
const tr = (en: string, arabic: string) => ar() ? arabic : en;
async function rpc(name: string, args: Record<string, unknown>) {
  const response = await fetch('/mcp', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  if (!response.ok) throw new Error(response.status === 429 ? tr('Too many requests. Try again in a minute.', 'طلبات كثيرة. جرّب بعد دقيقة.') : tr(`Server error (${response.status}).`, `تعذر الوصول للخادم (${response.status}).`));
  const result = await response.json();
  if (result.error || result.result?.isError) throw new Error(tr('The server could not complete this request. Check your inputs and try again.', 'تعذر تنفيذ الطلب. راجع المدخلات وحاول مجددًا.'));
  return result.result.structuredContent;
}
export function initConnect() {
  let toastTimer = 0;
  const toast = (message: string) => { const el = document.querySelector('#connect-copy-status')!; el.textContent = message; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { el.textContent = ''; }, 2200); };
  const copy = async (value: string) => { await navigator.clipboard.writeText(value); toast(tr('Copied.', 'تم النسخ.')); };
  const pill = document.querySelector<HTMLElement>('#connect-pill');
  const setState = (state: string) => { if (pill) pill.dataset.state = state; };
  const health = document.querySelector<HTMLElement>('#connect-health')!;
  const check = document.querySelector<HTMLButtonElement>('#connect-check')!;
  const cli = document.querySelector<HTMLAnchorElement>('#connect-cli')!;
  let ready = false;
  const disableLinks = (enabled: boolean) => {
    document.querySelectorAll<HTMLAnchorElement>('[data-one-click]').forEach(a => { a.setAttribute('aria-disabled', String(!enabled)); a.tabIndex = enabled ? 0 : -1; });
  };
  document.querySelectorAll<HTMLAnchorElement>('[data-one-click],#connect-cli').forEach(a => a.addEventListener('click', e => { if (a.getAttribute('aria-disabled') === 'true') e.preventDefault(); }));
  const verify = async () => {
    check.disabled = true; ready = false; disableLinks(false); cli.setAttribute('aria-disabled', 'true'); cli.tabIndex = -1;
    setState('checking'); health.textContent = tr('Checking server and catalog…', 'جارٍ فحص الخادم والكتالوج…');
    try {
      const response = await fetch('/mcp/health', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json();
      if (data.status !== 'ok' || data.version !== '2.1.0') throw new Error('unavailable');
      const response2 = await fetch('/mcp', { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) });
      if (!response2.ok) throw new Error('unavailable');
      const tools = (await response2.json()).result?.tools?.map((t: { name: string }) => t.name) || [];
      if (!['search_skills','recommend_skills','get_skill','check_compatibility','scan_skill','install_plan','search_agents','search_prompts','check_updates'].every(n => tools.includes(n))) throw new Error('unavailable');
      ready = true; disableLinks(true);
      cli.setAttribute('aria-disabled', String(!data.cli?.download_available)); cli.tabIndex = data.cli?.download_available ? 0 : -1;
      setState('ok'); health.textContent = tr(`Server and catalog responded · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, `الخادم والكتالوج استجابوا · ${new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`);
    } catch {
      setState('fail'); health.textContent = tr('Could not verify the server. One-click links are off until it responds.', 'تعذر التحقق من الخادم. روابط الضغطة الوحدة معطّلة لين يرد.');
    } finally { check.disabled = false; }
  };
  check.addEventListener('click', verify);
  document.querySelectorAll<HTMLButtonElement>('[data-client]').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('[data-client]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    document.querySelectorAll<HTMLElement>('[data-client-panel]').forEach(panel => { panel.hidden = panel.dataset.clientPanel !== button.dataset.client; });
    const select = document.querySelector<HTMLSelectElement>('[name=tool]')!;
    if ([...select.options].some(o => o.value === button.dataset.client)) select.value = button.dataset.client!;
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(button.dataset.copy || ''); toast(tr('Copied.', 'تم النسخ.')); }
    catch { toast(tr('Copy failed. Select and copy the text manually.', 'تعذر النسخ. حدد النص وانسخه يدويًا.')); }
  }));
  const planner = initPlan(copy);
  const form = document.querySelector<HTMLFormElement>('#autoskills-form')!;
  const status = document.querySelector<HTMLElement>('#auto-status')!;
  const results = document.querySelector<HTMLElement>('#auto-results')!;
  function text(tag: string, value: string) { const node = document.createElement(tag); node.textContent = value; return node; }
  form.addEventListener('submit', async e => {
    e.preventDefault(); results.replaceChildren();
    if (!ready) { status.textContent = tr('Verify the server above before searching.', 'افحص الخادم أعلاه قبل البحث.'); return; }
    const values = new FormData(form);
    const list = (key: string) => String(values.get(key) || '').split(/[,،]/).map(x => x.trim()).filter(Boolean).slice(0,8).map(x => x.slice(0,60));
    const frameworks = list('frameworks'), languages = list('languages'), requirements = String(values.get('requirements') || '').trim();
    if (!frameworks.length && !languages.length && !requirements) { status.textContent = tr('Enter a framework, language or requirement.', 'اكتب إطارًا أو لغة أو احتياجًا.'); return; }
    const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!; submit.disabled = true;
    status.textContent = tr('Searching the real catalog…', 'جارٍ البحث في الكتالوج…');
    try {
      const data = await rpc('recommend_skills', { frameworks, languages, requirements, tool: values.get('tool'), limit: 3 });
      status.textContent = data.results.length ? tr(`${data.results.length} suggestions. Review before installing.`, `${data.results.length} ترشيحات. راجعها قبل التثبيت.`) : tr('No matching skills. Try broader technology names.', 'لا توجد سكلز مطابقة. جرّب أسماء تقنيات أوسع.');
      for (const item of data.results) {
        const card = document.createElement('article');
        const link = document.createElement('a'); link.href = `/i/${encodeURIComponent(item.id)}/`; link.textContent = item.title; card.append(link);
        card.append(text('p', ar() && item.description_ar ? item.description_ar : item.description));
        card.append(text('p', `${item.license} · ${item.scan} · ${item.reasons.join(' / ')}`));
        card.append(text('p', tr('Overlap with earlier suggestions: ', 'التداخل مع الترشيحات السابقة: ') + (item.overlap?.join(', ') || tr('None', 'لا يوجد'))));
        planner.addSelection(card, item.id);
        const review = text('button', tr('Review installation plan', 'مراجعة خطة التثبيت')) as HTMLButtonElement; review.type = 'button'; review.className = 'skilo-btn'; review.dataset.review = '';
        review.addEventListener('click', async () => {
          review.disabled = true;
          try {
            const plan = await rpc('install_plan', { id: item.id, tool: values.get('tool') });
            const summary = plan.installable ? tr('Approval required in your AI tool or terminal. This page writes no files.', 'الموافقة مطلوبة داخل أداتك أو الطرفية. هذه الصفحة لا تعدّل ملفات.') : tr('Installation blocked: ', 'التثبيت مرفوض: ') + plan.reason;
            renderPlan({ ...plan, note: summary }, card); review.remove();
          } catch (err) { card.append(text('p', (err as Error).message)); review.disabled = false; }
        });
        card.append(review); results.append(card);
      }
    } catch (err) { status.textContent = (err as Error).message; }
    finally { submit.disabled = false; }
  });
  verify();
}
