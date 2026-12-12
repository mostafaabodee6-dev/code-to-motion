import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { getItem, getMeta, isAr, L, TYPE_LABEL, REVIEW_LABEL, STATUS_LABEL, renderMarkdown, installFor, toggleFav, lib, pushHistory,
  preferredTool, setPreferredTool, copy, itemUrl, INSTALLABLE, type Item, type Meta } from '../lib/hub';
import { TypeMark } from './HubExplorer';
import ToolLogo from './ToolLogo';
import ItemFeedback from './ItemFeedback';
import QuickVote from './QuickVote';
import { compareList, setCompareList } from '../lib/compare';
import { getCounts, trackDownloads } from '../lib/ctm-supabase';

// Same list pages as the server-rendered breadcrumb in cloudflare/worker.js, so the link does not change after hydration.
const TYPE_PATH: Record<string, string> = { skill: 'skills', agent: 'agents', command: 'commands', mcp: 'mcp-servers', plugin: 'plugins', hook: 'hooks', workflow: 'workflows',
  prompt: 'prompts', setting: 'settings', instruction: 'instructions', template: 'templates', tool: 'tools', example: 'examples', tutorial: 'tutorials', power: 'powers' };

function CopyBtn({ text, ar, label, onCopied }: { text: string; ar: boolean; label?: string; onCopied?: () => void }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="hub-btn hub-btn-soft" onClick={async () => { if (await copy(text)) { setOk(true); onCopied?.(); setTimeout(() => setOk(false), 1500); } }}>
      {ok ? (ar ? 'تم النسخ' : 'Copied') : label || (ar ? 'نسخ' : 'Copy')}
    </button>
  );
}

// On phones the secondary panels start folded so the install command and content come first.
function useNarrow() {
  const [n, setN] = useState(false);
  useEffect(() => { const m = matchMedia('(max-width: 640px)'); const f = () => setN(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return n;
}
function Fold({ id, title, open, className = '', children }: { id: string; title: string; open: boolean; className?: string; children: any }) {
  return (
    <section className={`hub-panel hub-fold ${className}`} aria-labelledby={id}>
      <details open={open} key={String(open)}><summary><h2 id={id}>{title}</h2></summary>{children}</details>
    </section>
  );
}

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function HubItem({ initialItem, initialMeta }: { initialItem?: Item; initialMeta?: Meta }) {
  const [ar, setAr] = useState(true);
  // /i/<id>/ pages carry the item in the page (#skilo-item) next to a server-rendered copy (#skilo-ssr):
  // read it before the first render so the view replaces the copy in place, without a loading state.
  const [embedded] = useState<{ item: Item; h: number } | null>(() => {
    if (initialItem || typeof document === 'undefined') return null;
    const el = document.getElementById('skilo-item');
    const ssr = document.getElementById('skilo-ssr');
    try { return el?.textContent?.trim().startsWith('{') ? { item: JSON.parse(el.textContent) as Item, h: ssr?.offsetHeight || 0 } : null; } catch { return null; }
  });
  const [item, setItem] = useState<Item | null | undefined>(initialItem || embedded?.item);
  useLayoutEffect(() => { if (embedded) document.getElementById('skilo-ssr')?.remove(); }, []);
  const [meta, setMeta] = useState<Meta | null>(initialMeta || null);
  const [tool, setTool] = useState('claude-code');
  const [fav, setFav] = useState(false);
  const [copied, setCopied] = useState(false);
  // how many visitors copied this item's install command (counted once per browser per day, Supabase ctm_downloads key hub/<id>)
  const [copies, setCopies] = useState(0);
  const dlKey = item ? `hub/${item.id}` : '';
  useEffect(() => { if (dlKey) getCounts().then((c) => setCopies(c[dlKey]?.total ?? 0)).catch(() => {}); }, [dlKey]);
  const installCopied = () => { setCopied(true); if (dlKey) trackDownloads([dlKey]).then(() => getCounts()).then((c) => setCopies(c[dlKey]?.total ?? 0)).catch(() => {}); };
  const [more, setMore] = useState(false);
  const narrow = useNarrow();
  const [raw, setRaw] = useState(false);
  const [showAr, setShowAr] = useState(false);

  useEffect(() => {
    setAr(isAr()); setTool(preferredTool());
    if (initialItem) {
      setFav(!!lib().fav[initialItem.id]);
      pushHistory({ id: initialItem.id, n: initialItem.title || initialItem.name, t: initialItem.type, h: initialItem.shard ?? -1 });
      if (!initialMeta) getMeta().then(setMeta);
      return;
    }
    getMeta().then(setMeta);
    if (embedded) {
      const it = embedded.item;
      setFav(!!lib().fav[it.id]);
      pushHistory({ id: it.id, n: it.title || it.name, t: it.type, h: -1 });
      return;
    }
    const fromPath = location.pathname.match(/^\/i\/([^/]+)\/?$/);
    const id = fromPath ? decodeURIComponent(fromPath[1]) : new URLSearchParams(location.search).get('id') || '';
    getItem(id).then((it) => {
      document.getElementById('skilo-ssr')?.remove();
      setItem(it);
      if (it) {
        document.title = `${it.title || it.name} · Skilo`;
        setFav(!!lib().fav[it.id]);
        pushHistory({ id: it.id, n: it.title || it.name, t: it.type, h: -1 });
      }
    }).catch(() => setItem(null));
  }, []);

  const html = useMemo(() => (item?.content && item.type !== 'workflow' && !(item.type === 'tool' && item.platform === 'Flowise') ? renderMarkdown(item.content, item.source?.url) : ''), [item]);
  const htmlAr = useMemo(() => ((item as any)?.content_ar ? renderMarkdown((item as any).content_ar, item.source?.url) : ''), [item]);
  if (item === undefined) return <div className="hub-item hub-skel" style={{ minHeight: 320 }} aria-busy="true" />;
  if (item === null) return (
    <div className="hub-empty" data-no-i18n>
      <p>{ar ? 'هذا العنصر غير موجود أو تم حذفه من المصدر.' : 'This item does not exist or was removed by its source.'}</p>
      <a className="hub-btn" href="/explore/">{ar ? 'ارجع للاستكشاف' : 'Back to Explore'}</a>
    </div>
  );

  const toolObj = meta?.tools.find((t) => t.id === tool) || meta?.tools[0];
  const status = item.compat[tool] || 'unknown';
  const steps = toolObj ? installFor(item, toolObj) : [];
  const cat = meta?.categories?.find((c) => c.id === item.category);
  const fileName = item.type === 'skill' ? 'SKILL.md' : `${(item.name || 'item').replace(/[^\w.-]+/g, '-')}.md`;

  return (
    <div className="hub-item" data-no-i18n style={embedded?.h ? { minHeight: embedded.h } : undefined}>
      <nav className="hub-crumbs" aria-label={ar ? 'المسار' : 'Breadcrumb'}>
        <a href="/explore/">{ar ? 'استكشف' : 'Explore'}</a><span aria-hidden="true">/</span>
        <a href={TYPE_PATH[item.type] ? `/${TYPE_PATH[item.type]}/` : `/explore/?type=${item.type}`}>{L(TYPE_LABEL[item.type], ar)}</a>
        {cat && <><span aria-hidden="true">/</span><a href={`/categories/${cat.id}/`}>{ar ? cat.ar : cat.en}</a></>}
      </nav>

      <header className="hub-item-head ios-app-head">
        <span className="ios-app-icon"><TypeMark t={item.type} /></span>
        <div className="ios-app-id">
          <h1 dir="auto">{item.title || item.name}</h1>
          <p className="ios-app-sub" dir="auto"><bdi>{item.source.name}</bdi></p>
          <div className="ios-app-actions">
            {INSTALLABLE.includes(item.type) && steps.find((x) => x.code)
              ? <a className="hub-btn ios-get" href="#install">{ar ? 'تثبيت' : 'Install'}</a>
              : <a className="hub-btn ios-get" href={item.source.url} rel="noopener nofollow">{ar ? 'افتح المصدر' : 'Open source'}</a>}
            <button type="button" className={`ios-round${fav ? ' is-on' : ''}`} aria-pressed={fav} aria-label={fav ? (ar ? 'محفوظ في مكتبتي' : 'Saved') : (ar ? 'احفظ في مكتبتي' : 'Save to My Library')}
              onClick={() => { setFav(toggleFav({ id: item.id, n: item.title || item.name, t: item.type, h: -1, v: (item as any).hash })); import('../lib/library-sync').then((m) => m.syncLibrary()).catch(() => {}); }}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="ios-round" aria-label={ar ? 'أضف للمقارنة' : 'Add to compare'} onClick={() => {
              const l = compareList().filter((x) => x !== item.id); const next = [...l.slice(-2), item.id]; setCompareList(next);
              location.href = `/compare/?ids=${encodeURIComponent(next.join(','))}`; }}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 4v16M16 4v16M4 8h8M12 16h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
      </header>
      <ul className="ios-info" aria-label={ar ? 'معلومات' : 'Info'}>
        <li><small>{ar ? 'النوع' : 'Type'}</small><b>{L(TYPE_LABEL[item.type], ar)}</b></li>
        <li><small>{ar ? 'الترخيص' : 'License'}</small><b dir="ltr">{item.license.spdx}</b></li>
        <li><small>{ar ? 'المراجعة' : 'Review'}</small><b>{L(REVIEW_LABEL[item.review], ar)}</b></li>
        {cat && <li><small>{ar ? 'التصنيف' : 'Category'}</small><b>{ar ? cat.ar : cat.en}</b></li>}
      </ul>
      <div className="ios-about">
        <p className="hub-item-desc" dir="auto">{(ar && item.ar) || item.description || (ar ? 'بدون وصف من المصدر.' : 'No description from the source.')}</p>
        {ar && item.ar && item.description && <details className="hub-orig"><summary>الوصف الأصلي <span className="hub-muted">(English)</span></summary><p className="hub-small" dir="ltr" lang="en">{item.description}</p></details>}
        {ar && item.ar && <p className="hub-small">الوصف العربي مكتوب بمساعدة الذكاء الاصطناعي، والوصف الأصلي من المصدر بالإنجليزي فوقه.</p>}
        <div className="hub-tags">
          {item.reviewed && <span className="hub-badge hub-badge-rev" title={item.review_note || ''}>{ar ? 'راجعه Skilo' : 'Reviewed by Skilo'}</span>}
          {item.deprecated && <span className="hub-badge hub-badge-warn">{ar ? 'متوقف (Deprecated)' : 'Deprecated'}</span>}
          {item.tags.slice(0, 8).map((t) => <a key={t} className="hub-tag" rel="nofollow" href={`/explore/?q=${encodeURIComponent(t)}`}>{t}</a>)}
        </div>
      </div>

      {INSTALLABLE.includes(item.type) && steps.find((x) => x.code) && (
        <div className="hub-qinstall" id="install" role="region" aria-label={ar ? 'تثبيت سريع' : 'Quick install'}>
          <div className="hub-qinstall-head">
            <b>{ar ? 'ثبّته في ' : 'Install in '}<bdi>{toolObj?.name}</bdi></b>
            <a href="#use-h">{ar ? 'أداة ثانية أو طريقة ثانية' : 'Other tool or method'}</a>
          </div>
          <div className="hub-code hub-code-line"><pre dir="ltr" tabIndex={0}><code>{steps.find((x) => x.code)!.code}</code></pre>
            <CopyBtn text={steps.find((x) => x.code)!.code!} ar={ar} label={ar ? 'انسخ أمر التثبيت' : 'Copy install command'} onCopied={installCopied} /></div>
          {copies > 0 && <p className="hub-small hub-copies">{ar ? `نسخ أمر التثبيت ${copies.toLocaleString('en')} ${copies === 1 ? 'مرة' : 'مرات'}` : `Install command copied ${copies.toLocaleString('en')} ${copies === 1 ? 'time' : 'times'}`}</p>}
          <QuickVote id={item.id} tool={toolObj?.id} ar={ar} show={copied} />
        </div>
      )}

      {item.caution.length > 0 && (
        <div className="hub-warn" role="note">
          <strong>{ar ? 'انتبه قبل الاستخدام:' : 'Check before using:'}</strong> {item.caution.join(' · ')}.
          {' '}{ar ? 'اقرأ المحتوى كاملًا ولا تشغّل أوامر ما تفهمها.' : 'Read it fully and do not run commands you do not understand.'}
        </div>
      )}

      {(item.access || item.policy) && (
        <div className="hub-note" role="note">
          {item.access && <p><strong>{ar ? 'المتطلبات: ' : 'Needs: '}</strong><span dir="auto">{item.access}</span></p>}
          {item.policy === 'METADATA_ONLY' && <p>{ar ? 'هذا المصدر يسمح بعرض البيانات والرابط فقط، فلا ننسخ المحتوى. افتحه من المصدر.' : 'This source allows listing and linking only, so the content is not copied here. Open it at the source.'}</p>}
        </div>
      )}
      {item.deprecated && (
        <div className="hub-warn" role="note">{ar ? 'المصدر يقول إن هذا العنصر متوقف. استخدم البديل المذكور في المحتوى أو في المصدر.' : 'The source marks this item as deprecated. Use the replacement named in its content or at the source.'}</div>
      )}

      {Object.keys(item.compat || {}).length === 0 || !INSTALLABLE.includes(item.type) ? (
        <section className="hub-panel" aria-labelledby="use-h">
          <h2 id="use-h">{ar ? 'كيف تستخدمه' : 'How to use it'}</h2>
          <p>{item.type === 'tutorial' ? (ar ? 'هذا درس تعليمي: اقرأه هنا أو في المصدر. لا يُثبّت في أداة ذكاء اصطناعي.' : 'This is a lesson: read it here or at the source. It is not installed into an AI tool.')
            : item.type === 'example' ? (ar ? 'هذا مثال برمجي: افتح مجلده في المصدر وشغّله حسب تعليماته. ليس مكوّنًا يُثبّت في أداة ذكاء اصطناعي.' : 'This is a code example: open its folder at the source and follow its README. It is not a component you install into an AI tool.')
            : (ar ? 'هذه مكتبة أو أداة برمجية: ثبّتها حسب وثائقها الرسمية. ليست سكل ولا إيجنت.' : 'This is a library or tool: install it from its official docs. It is not a skill or an agent.')}</p>
          {item.install?.repo_path && <div className="hub-code"><pre dir="ltr"><code>{`git clone --depth 1 https://github.com/${item.source.repo}\ncd ${item.source.repo?.split('/')[1]}/${item.install.repo_path}`}</code></pre><CopyBtn text={`git clone --depth 1 https://github.com/${item.source.repo}\ncd ${item.source.repo?.split('/')[1]}/${item.install.repo_path}`} ar={ar} /></div>}
          <a className="hub-btn hub-btn-soft" href={item.source.url} target="_blank" rel="noopener noreferrer">{ar ? 'افتح في المصدر' : 'Open at source'}</a>
        </section>
      ) : (
      <section className="hub-panel" aria-labelledby="use-h">
        <h2 id="use-h">{ar ? 'استخدمه مع' : 'Use it with'}</h2>
        {(() => {
          // the tool you use first, then up to 5 with native support; every other tool sits in one menu
          const all = meta?.tools || [];
          const rank: Record<string, number> = { native: 0, compatible: 1, adapt: 2, experimental: 3, unknown: 4, unsupported: 5 };
          const sorted = [...all].sort((a, b) => (a.id === tool ? -1 : b.id === tool ? 1 : 0) || (rank[item.compat[a.id] || 'unknown'] - rank[item.compat[b.id] || 'unknown']));
          const shown = sorted.slice(0, 6); const rest = sorted.slice(6);
          const choose = (id: string) => { setTool(id); setPreferredTool(id); };
          return (
            <div className="hub-tools" role="radiogroup" aria-label={ar ? 'الأداة' : 'Tool'}>
              {shown.map((t) => {
                const st = item.compat[t.id] || 'unknown';
                return (
                  <button type="button" role="radio" aria-checked={tool === t.id} key={t.id} className={`hub-tool st-${st}${tool === t.id ? ' is-on' : ''}`}
                    onClick={() => choose(t.id)}>
                    <span className="hub-tool-name"><ToolLogo id={t.id} name={t.name} />{t.name}</span><small>{L(STATUS_LABEL[st], ar)}</small>
                  </button>
                );
              })}
              {rest.length > 0 && (
                <label className="hub-tool-more">
                  <span className="sr-only">{ar ? 'أداة أخرى' : 'Another tool'}</span>
                  <select value={rest.some((t) => t.id === tool) ? tool : ''} onChange={(e) => e.target.value && choose(e.target.value)}>
                    <option value="">{ar ? `أدوات أخرى (${rest.length})` : `Other tools (${rest.length})`}</option>
                    {rest.map((t) => <option key={t.id} value={t.id}>{t.name} · {L(STATUS_LABEL[item.compat[t.id] || 'unknown'], ar)}</option>)}
                  </select>
                </label>
              )}
            </div>
          );
        })()}
        <div className={`hub-status st-${status}`}>
          <strong>{toolObj?.name}: {L(STATUS_LABEL[status], ar)}</strong>
          {status === 'unknown' && <span>{ar ? ' — ما لقينا توثيق رسمي يؤكد الدعم. جرّبه على مسؤوليتك.' : ' — no official documentation confirms support yet.'}</span>}
          {toolObj && <a href={toolObj.docs} target="_blank" rel="noopener noreferrer">{ar ? 'الوثائق الرسمية' : 'Official docs'}</a>}
        </div>
        {steps.length === 0 ? (
          <p className="hub-muted">{status === 'unsupported' ? (ar ? 'هذا النوع لا يعمل مع هذه الأداة.' : 'This type does not work with this tool.') : (ar ? 'لا توجد طريقة تثبيت موثّقة لهذه الأداة.' : 'No documented install method for this tool.')}</p>
        ) : (
          <ol className="hub-steps">
            {steps.map((s, i) => (
              <li key={i}>
                <p>{L(s.title, ar)}</p>
                {s.steps && <ul>{s.steps.map((x, j) => <li key={j}>{L(x, ar)}</li>)}</ul>}
                {s.code && <div className={`hub-code${s.code.includes('\n') ? '' : ' hub-code-line'}`}><pre dir="ltr" tabIndex={0}><code>{s.code}</code></pre><CopyBtn text={s.code} ar={ar} onCopied={installCopied} /></div>}
                {s.link && <a className="hub-btn hub-btn-soft" href={s.link} target="_blank" rel="noopener noreferrer">{ar ? 'افتح في المصدر' : 'Open at source'}</a>}
              </li>
            ))}
          </ol>
        )}
        <p className="hub-small">{ar ? 'الأوامر تُنسخ فقط ولا تُنفذ من الموقع. راجعها قبل تشغيلها في جهازك.' : 'Commands are only copied, never run by the site. Review them before running.'}</p>
      </section>
      )}

      <section className="hub-panel" aria-labelledby="content-h">
        <div className="hub-panel-head">
          <h2 id="content-h">{ar ? 'المحتوى' : 'Content'}</h2>
          {item.content && (
            <div className="hub-actions">
              {htmlAr && (
                <div className="hub-viewtoggle" role="group" aria-label={ar ? 'لغة المحتوى' : 'Content language'}>
                  <button type="button" aria-pressed={!showAr} onClick={() => setShowAr(false)}>{ar ? 'الأصل' : 'Original'}</button>
                  <button type="button" aria-pressed={showAr} onClick={() => setShowAr(true)}>{ar ? 'ترجمة عربية' : 'Arabic translation'}</button>
                </div>
              )}
              <button type="button" className="hub-btn hub-btn-soft" onClick={() => setRaw(!raw)}>{raw ? (ar ? 'عرض منسق' : 'Formatted') : (ar ? 'النص الخام' : 'Raw text')}</button>
              <CopyBtn text={item.content} ar={ar} label={ar ? 'نسخ المحتوى' : 'Copy content'} />
              <button type="button" className="hub-btn hub-btn-soft" onClick={() => download(fileName, item.content!)}>{ar ? `تنزيل ${fileName}` : `Download ${fileName}`}</button>
              {item.type === 'prompt' && <a className="hub-btn hub-btn-soft" rel="nofollow" href={`/prompt-builder/?id=${encodeURIComponent(item.id)}`}>{ar ? 'افتح في منشئ البرومبت' : 'Open in Prompt Builder'}</a>}
            </div>
          )}
        </div>
        {!item.content ? (
          <p className="hub-muted">
            {ar ? 'ترخيص هذا العنصر لا يسمح لنا بإعادة نشر محتواه هنا، لذلك نعرض وصفه ورابط المصدر فقط.' : "This item's license does not let us republish its content here, so we only show its description and a link to the source."}
          </p>
        ) : showAr && htmlAr ? (
          <>
            <p className="hub-note" role="note">{ar
              ? `ترجمة عربية من Skilo بمساعدة الذكاء الاصطناعي${(item as any).translation?.reviewed ? ' وراجعها شخص' : '، ما راجعها شخص بعد'}. للقراءة والفهم بس: أداتك تستخدم النص الأصلي، وهو اللي ينسخ ويتنزل ويتثبت.${(item as any).translation?.outdated ? ' الأصل تغيّر بعد الترجمة، فارجع له.' : ''}`
              : `Arabic translation by Skilo, AI-assisted${(item as any).translation?.reviewed ? ' and reviewed' : ', not yet reviewed by a person'}. For reading only: your tool uses the original, which is what is copied, downloaded and installed.${(item as any).translation?.outdated ? ' The original changed after this translation.' : ''}`}</p>
            <div className="markdown-body hub-md" dir="rtl" lang="ar" tabIndex={0} dangerouslySetInnerHTML={{ __html: htmlAr }} />
          </>
        ) : raw || !html ? (
          <pre className="hub-raw" dir="ltr" tabIndex={0}><code>{item.content}</code></pre>
        ) : (
          <div className={`markdown-body hub-md${narrow && !more && (item.content?.length || 0) > 1500 ? ' hub-clip' : ''}`} dir="auto" tabIndex={0} aria-label={ar ? 'المحتوى' : 'Content'} dangerouslySetInnerHTML={{ __html: html }} />
        )}
        {narrow && !more && item.content && !raw && !(showAr && htmlAr) && item.content.length > 1500 && (
          <button type="button" className="hub-btn hub-btn-soft hub-more" onClick={() => setMore(true)}>{ar ? 'اعرض المحتوى كامل' : 'Show the full content'}</button>
        )}
        {item.truncated && <p className="hub-small">{ar ? 'المحتوى طويل وتم اختصاره هنا. النسخة الكاملة في المصدر.' : 'Long content was cut here. The full version is at the source.'}</p>}
      </section>

      <Fold id="src-h" className="hub-facts" open={!narrow} title={ar ? 'المصدر والترخيص' : 'Source and license'}>
        <dl>
          <dt>{ar ? 'المصدر' : 'Source'}</dt><dd><a href={`/sources/${item.source.id}/`}>{item.source.name}</a></dd>
          {typeof (item.source as any).stars === 'number' && <><dt>{ar ? 'نجوم المستودع على GitHub' : 'Repository stars on GitHub'}</dt><dd className="font-ui-mono">★ {(item.source as any).stars.toLocaleString('en-US')}</dd></>}
          {(item.source as any).pushed && <><dt>{ar ? 'آخر تحديث للمستودع' : 'Repository last updated'}</dt><dd className="font-ui-mono">{(item.source as any).pushed}{(item.source as any).archived ? (ar ? ' · مؤرشف (متوقف)' : ' · archived') : ''}</dd></>}
          <dt>{ar ? 'الملف' : 'File'}</dt><dd><a href={item.source.url} target="_blank" rel="noopener noreferrer" dir="ltr">{item.source.repo ? `${item.source.repo}/${item.source.path}` : item.source.url}</a></dd>
          <dt>{ar ? 'الترخيص' : 'License'}</dt><dd>{item.license.spdx}{item.license.file ? ` (${item.license.file})` : ''}{(item.license as any).checked ? (ar ? ' · راجعه Skilo' : ' · checked by Skilo') : ''}</dd>
          {(item as any).first_seen && <><dt>{ar ? 'أول ظهور في Skilo' : 'First seen by Skilo'}</dt><dd className="font-ui-mono">{(item as any).first_seen}</dd></>}
          {(item as any).updated && (item as any).updated !== (item as any).first_seen && <><dt>{ar ? 'آخر تغيير رصده Skilo' : 'Last change seen by Skilo'}</dt><dd className="font-ui-mono">{(item as any).updated}</dd></>}
          {item.rev && <><dt>{ar ? 'الإصدار' : 'Version'}</dt><dd dir="ltr"><code>{item.rev}</code></dd></>}
          {item.upstream && <><dt>{ar ? 'الأصل' : 'Upstream'}</dt><dd dir="ltr">{item.upstream}</dd></>}
          {item.also_in && item.also_in.length > 0 && <><dt>{ar ? 'موجود أيضًا في' : 'Also in'}</dt><dd>{item.also_in.map((a, i) => <span key={i}>{i ? '، ' : ''}<a href={a.url} target="_blank" rel="noopener noreferrer">{a.name}</a></span>)}</dd></>}
        </dl>
        <p className="hub-small">
          {item.reviewed ? (ar ? 'راجع Skilo تصنيف هذا العنصر. المراجعة ليست ضمانًا للأمان.' : 'Skilo reviewed how this item is listed. A review is not a safety guarantee.')
            : (ar ? 'لم يراجع Skilo هذا العنصر يدويًا. «مصدر رسمي» يعني أن الناشر هو صاحب الأداة، وليس ضمانًا للأمان.' : 'Skilo has not hand-reviewed this item. "Official source" means the publisher owns the tool; it is not a safety guarantee.')}
          {' '}<a rel="nofollow" href={`/report/?item=${encodeURIComponent(item.id)}`}>{ar ? 'بلّغ عن مشكلة' : 'Report a problem'}</a>
        </p>
      </Fold>
      {(() => {
        const sc = (item as any).scan || { s: 'unscanned', f: [] };
        const T: Record<string, [string, string]> = {
          clean: ['لم تُكتشف مخاطر في الفحص المحدد', 'No risks found by the listed checks'], warn: ['انتبه', 'Caution'],
          unscanned: ['لم يُفحص', 'Not scanned'], blocked: ['محظور', 'Blocked'] };
        const D: Record<string, [string, string]> = {
          clean: ['فحص نصي ثابت للملف المنسوخ. هذا مو ضمان أمان.', 'A static text check of the copied file. Not a safety guarantee.'],
          warn: ['انطبقت قاعدة أو أكثر، اقرأ الملف قبل ما تستخدمه.', 'One or more rules matched: read the file before using it.'],
          unscanned: ['ما ننسخ نص هذا العنصر (ترخيص أو سياسة المصدر)، فافحصه من مصدره.', 'Skilo does not copy this text (license or source policy), so check it at the source.'],
          blocked: ['انطبقت قاعدة عالية الخطورة: أخفينا النص وما فيه أمر تثبيت.', 'A high-risk rule matched: the text is hidden and there is no install command.'] };
        return (
          <Fold id="scan-h" className="hub-facts" open={!narrow || sc.s === 'warn' || sc.s === 'blocked'} title={ar ? 'فحص الأمان' : 'Security scan'}>
            <p><span className={`hub-scan hub-scan-${sc.s}`}>{(T[sc.s] || T.unscanned)[ar ? 0 : 1]}</span></p>
            <p className="hub-small">{(D[sc.s] || D.unscanned)[ar ? 0 : 1]}</p>
            <dl>
              {sc.f && sc.f.length > 0 && <><dt>{ar ? 'القواعد اللي انطبقت' : 'Rules matched'}</dt><dd dir="ltr">{sc.f.join(', ')}</dd></>}
              {sc.d && <><dt>{ar ? 'التاريخ' : 'Date'}</dt><dd className="font-ui-mono">{sc.d}</dd></>}
              {sc.v && <><dt>{ar ? 'إصدار القواعد' : 'Rules version'}</dt><dd className="font-ui-mono">{sc.v}</dd></>}
              {sc.h && <><dt>{ar ? 'بصمة الملف' : 'File hash'}</dt><dd className="font-ui-mono" dir="ltr">sha256 {sc.h}…</dd></>}
            </dl>
            <p className="hub-small"><a href="/docs/security-scan/">{ar ? 'وش نفحص ووش ما نفحص' : 'What is and is not checked'}</a></p>
          </Fold>
        );
      })()}
      {(item as any).translations && (item as any).translations.length > 0 && (
        <section className="hub-panel" aria-labelledby="tr-h">
          <h2 id="tr-h">{ar ? 'ترجمات من المصدر' : 'Translations at the source'}</h2>
          <p className="hub-small">{(item as any).translations.map((x: any, n: number) => <span key={n}>{n ? ' · ' : ''}<a href={x.url} target="_blank" rel="noopener noreferrer" dir="ltr">{x.lang}</a></span>)}</p>
        </section>
      )}
      {Array.isArray((item as any).topics) && (item as any).topics.length > 0 && (
        <section className="hub-panel" aria-labelledby="top-h">
          <h2 id="top-h">{ar ? 'المواضيع' : 'Topics'}</h2>
          <p className="hub-tags">{(item as any).topics.map((x: [string, string, string]) => (
            <a key={x[0]} className="hub-tag" href={`/topics/${encodeURIComponent(x[0])}/`}>{ar ? x[2] : x[1]}</a>))}</p>
        </section>
      )}
      {(item as any).related && (item as any).related.length > 0 && (
        <section className="hub-panel" aria-labelledby="rel-h">
          <h2 id="rel-h">{ar ? 'عناصر مشابهة' : 'Similar items'}</h2>
          <ul className="hub-related">
            {(item as any).related.map((r: any) => (
              <li key={r.id}><a href={itemUrl(r.id)}><b dir="auto">{r.n}</b><span className="hub-small">{L(TYPE_LABEL[r.y], ar)}</span>
                {r.d && <span className="hub-related-d" dir="auto">{r.d}</span>}</a></li>))}
          </ul>
          <p className="hub-small">{ar ? 'اخترناها آليًا: نفس النوع والتصنيف وكلمات مشتركة في الاسم أو الوسوم.' : 'Picked automatically: same type and category, shared name words or tags.'}{' '}
            <a rel="nofollow" href={`/compare/?ids=${encodeURIComponent([item.id, ...(item as any).related.slice(0, 2).map((r: any) => r.id)].join(','))}`}>{ar ? 'قارنه مع أول اثنين' : 'Compare with the first two'}</a></p>
        </section>
      )}
      <Fold id="badge-h" open={false} title={ar ? 'شارة لملف README' : 'README badge'}>
        <p className="hub-small">{ar ? 'إذا أنت صاحب هذا العنصر، حط الشارة في README عشان الناس يلقون صفحته وأوامر التثبيت.' : 'If you publish this item, add the badge to your README so people find its page and install commands.'}</p>
        <p><img src="/badge.svg" alt="On Skilo" width="104" height="20" loading="lazy" /></p>
        <div className="hub-code"><pre dir="ltr"><code>{`[![On Skilo](https://skilo.site/badge.svg)](https://skilo.site${itemUrl(item.id)})`}</code></pre>
          <CopyBtn text={`[![On Skilo](https://skilo.site/badge.svg)](https://skilo.site${itemUrl(item.id)})`} ar={ar} label={ar ? 'انسخ كود الشارة' : 'Copy badge code'} /></div>
      </Fold>
      <ItemFeedback id={item.id} ar={ar} tools={(meta?.tools || []).map((t: any) => ({ id: t.id, name: t.name }))} />
      <p className="hub-small"><a href={itemUrl(item.id)} dir="ltr">{ar ? 'رابط دائم' : 'Permalink'}</a></p>
    </div>
  );
}
