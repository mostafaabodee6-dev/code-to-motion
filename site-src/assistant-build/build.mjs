// Builds the Skilo assistant (CopilotKit chat) as a separate bundle that the site loads only when a visitor taps "Ask".
// Usage (from this folder): npm ci && node build.mjs  → writes ../../assistant/ (served at /assistant/; listed in ../public-manifest.txt).
// Optional heavy pieces the assistant never uses (CopilotKit's dev inspector, Mermaid diagrams) are stubbed out.
import { build } from 'esbuild';
import { rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const OUT = process.argv[2] || '../../assistant';
// After building into the repo root, list the new files in site-src/public-manifest.txt (lines starting with assistant/).
const STUB = /^(@copilotkit\/web-inspector|mermaid|@mermaid-js\/parser|cytoscape(-.*)?)$/;
const stub = { name: 'stub', setup(b) {
  b.onResolve({ filter: STUB }, (a) => ({ path: a.path, namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'const x = new Proxy(function(){}, { get: () => x, apply: () => x, construct: () => x }); export default x;', loader: 'js' }));
} };
rmSync(OUT, { recursive: true, force: true });
const r = await build({ metafile: true, entryPoints: { app: 'app.tsx' }, outdir: OUT, bundle: true, splitting: true, format: 'esm', minify: true,
  target: 'es2020', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', logLevel: 'error',
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file' }, assetNames: '[name]-[hash]', chunkNames: 'c/[hash]', plugins: [stub] });

// Licence notices of every package that ended up in the bundle (MIT and others require keeping them).
const pkgs = new Map();
for (const f of Object.keys(r.metafile.inputs)) {
  const m = f.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//); if (!m || pkgs.has(m[1])) continue;
  try { const pj = JSON.parse(readFileSync(m[1] + '/package.json', 'utf8')); pkgs.set(m[1], pj); } catch {}
}
const notices = [...pkgs].sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([dir, pj]) => {
  const lf = existsSync(dir) ? readdirSync(dir).find((x) => /^(licen[cs]e|copying)(\.|$)/i.test(x)) : null;
  return `== ${pj.name}@${pj.version} (${pj.license || 'see package'})\n${lf ? readFileSync(dir + '/' + lf, 'utf8').trim() : ''}`;
});
writeFileSync(OUT + '/THIRD-PARTY-NOTICES.txt', `Third-party software in /assistant/ (the Skilo assistant chat UI, built with CopilotKit).\n\n${notices.join('\n\n')}\n`);
