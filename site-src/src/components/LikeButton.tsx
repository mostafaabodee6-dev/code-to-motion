import { useEffect, useState } from 'react';
import { likeInfo, toggleLike } from '../lib/ctm-supabase';

// ♥ button stored in Supabase: one like per visitor per component.
export default function LikeButton({ itemKey }: { itemKey: string }) {
  const [state, setState] = useState<{ count: number; liked: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { likeInfo(itemKey).then(setState); }, [itemKey]);
  async function click() {
    if (busy) return;
    setBusy(true);
    const prev = state;
    if (state) setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
    const r = await toggleLike(itemKey);
    setState(r ?? prev);
    setBusy(false);
  }
  const liked = !!state?.liked;
  return (
    <button type="button" onClick={click} aria-pressed={liked} title="Like"
      className={`skilo-like ${liked ? 'is-liked' : ''}`}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.6 4.5c2 0 3.4 1.1 4.4 2.6 1-1.5 2.4-2.6 4.4-2.6 3.6 0 5.7 3.8 4.2 7.3C19.5 16.4 12 21 12 21z"
          fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" />
      </svg>
      <span className="font-ui-mono">{state ? state.count.toLocaleString('en-US') : '·'}</span>
    </button>
  );
}
