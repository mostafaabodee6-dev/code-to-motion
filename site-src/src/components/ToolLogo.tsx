import { TOOL_LOGOS } from '../lib/tool-logos';
export default function ToolLogo({ id, name, size = 16 }: { id: string; name: string; size?: number }) {
  const l = TOOL_LOGOS[id];
  if (typeof l === 'string') return <svg className="hub-logo" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={l} fill="currentColor" /></svg>;
  if (l) return (
    <svg className="hub-logo" viewBox={l.vb} width={size} height={size} aria-hidden="true">
      <g transform={l.t}><path d={l.d} fill="currentColor" fillRule="evenodd" /></g>
    </svg>
  );
  const ini = name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return <span className="hub-logo hub-logo-txt" style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">{ini}</span>;
}
