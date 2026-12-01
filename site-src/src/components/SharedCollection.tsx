import { useEffect, useState } from 'react';
import { collectionsApi } from '../lib/collections-api';
import { componentPath } from '../lib/component-url';
import type { Collection } from '../lib/types';

const FLAGS: Record<string, string> = {
  agent: '--agent', command: '--command', setting: '--setting', hook: '--hook', mcp: '--mcp',
  skill: '--skill', mod: '--mod', loop: '--loop', plugin: '--plugin', template: '--template',
};

export default function SharedCollection() {
  const [col, setCol] = useState<Collection | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const slug = new URLSearchParams(location.search).get('s') ?? '';
    if (!slug) { setCol(null); return; }
    collectionsApi.getShared(slug).then(setCol).catch(() => setCol(null));
  }, []);

  if (col === undefined) return <p className="p-8 text-[var(--color-text-tertiary)]">Loading…</p>;
  if (!col) return <p className="p-8 text-[var(--color-text-secondary)]">This collection is not shared or does not exist.</p>;

  const groups: Record<string, string[]> = {};
  for (const it of col.collection_items) {
    const t = it.component_type.replace(/s$/, '');
    (groups[t] ??= []).push(it.component_path.replace(/\.(md|json)$/, ''));
  }
  const cmd = 'npx claude-code-templates@latest ' + Object.entries(groups)
    .map(([t, ps]) => `${FLAGS[t] ?? '--' + t} ${ps.join(',')}`).join(' ') + ' --yes';

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-1">{col.name}</h1>
      <p className="text-[13px] text-[var(--color-text-tertiary)] mb-6">{col.collection_items.length} components</p>
      {col.collection_items.length > 0 && (
        <div className="flex items-start gap-2 mb-8 p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <code className="flex-1 text-[12px] break-all" dir="ltr">{cmd}</code>
          <button className="text-[12px] px-3 py-1.5 rounded-md bg-[var(--color-accent)] text-white"
            onClick={() => { navigator.clipboard.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
      <ul className="divide-y divide-[var(--color-border)] border border-[var(--color-border)] rounded-lg">
        {col.collection_items.map((it) => (
          <li key={it.id}>
            <a className="flex items-center justify-between px-4 py-3 hover:bg-[var(--color-surface-2)]"
              href={componentPath(it.component_type, it.component_path)}>
              <span>{it.component_name}</span>
              <span className="font-ui-mono text-[11px] text-[var(--color-text-tertiary)]">{it.component_type}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
