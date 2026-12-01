import { useEffect, useState } from 'react';
import { getPublicStats, type PublicStats } from '../lib/ctm-supabase';

// Live numbers for the home hero: visitors first, then downloads and likes.
export default function SkiloStats() {
  const [s, setS] = useState<PublicStats | null>(null);
  useEffect(() => { getPublicStats().then(setS); }, []);
  const n = (x?: number) => (s ? (x ?? 0).toLocaleString('en-US') : '—');
  const items: Array<[string, string, string]> = [
    ['visitors', 'Visitors', n(s?.visitors)],
    ['downloads', 'Downloads', n(s?.downloads)],
    ['likes', 'Likes', n(s?.likes)],
  ];
  return (
    <div className="skilo-stats" aria-live="polite">
      {items.map(([k, label, v]) => (
        <div key={k} className={`skilo-stat skilo-stat-${k}`}>
          <span className="skilo-stat-value font-ui-mono">{v}</span>
          <span className="skilo-stat-label">{label}</span>
        </div>
      ))}
    </div>
  );
}
