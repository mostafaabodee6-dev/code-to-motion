import { TOOL_LOGOS } from '../lib/tool-logos';
export default function ToolLogo({ id, name, size = 16 }: { id: string; name: string; size?: number }) {
  const d = TOOL_LOGOS[id];
  if (d) return <svg className="hub-logo" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
  const ini = name.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return <span className="hub-logo hub-logo-txt" style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden="true">{ini}</span>;
}
