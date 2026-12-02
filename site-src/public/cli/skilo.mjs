#!/usr/bin/env node
// Skilo CLI — find and install AI skills from https://skilo.site, one file, no dependencies (Node 18+).
//
//   node skilo.mjs search pdf --tool cursor
//   node skilo.mjs info 01-skill-skills-pdf-skill-md
//   node skilo.mjs add 01-skill-skills-pdf-skill-md --tool claude-code      (shows the plan, asks before writing)
//   node skilo.mjs packs                       (role packs: designer, marketer, arabic-content…)
//   node skilo.mjs add-pack designer --tool claude-code   (one plan for the whole pack, one confirmation)
//   node skilo.mjs list | update [id] | remove <id> | doctor
//
// Safety: the CLI only writes one SKILL.md per skill, inside the tool's documented skills folder, after you
// confirm. It never runs scripts or commands from the skill, never writes through symlinks or outside that
// folder, keeps a backup of anything it replaces, and records what it wrote in skilo-lock.json.
// Options: --tool <id>  --user (install in your home folder)  --yes (no prompt)  --dry-run  --force  --json

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';

const VERSION = '1.1.0';
const BASE = (process.env.SKILO_URL || 'https://skilo.site').replace(/\/$/, '');
const ID_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/i;

const argv = process.argv.slice(2);
const flags = {}; const args = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    if (['tool', 'type'].includes(k)) flags[k] = argv[++i]; else flags[k] = true;
  } else args.push(a);
}
const cmd = args.shift();
const out = (...x) => console.log(...x);
const die = (msg, code = 1) => { console.error(`skilo: ${msg}`); process.exit(code); };

function shardOf(id) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h % 1024;
}
const sha12 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12);

async function mcp(name, args) {
  const r = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  if (!r.ok) die(`server answered ${r.status}`);
  const j = await r.json();
  if (j.error) die(j.error.message);
  if (j.result.isError) die(j.result.content?.[0]?.text || 'error');
  return j.result.structuredContent;
}
async function item(id) {
  if (!ID_RE.test(id)) die('that is not a Skilo id (see `search`)');
  const r = await fetch(`${BASE}/hub/items/${String(shardOf(id)).padStart(4, '0')}.json`);
  if (!r.ok) die(`could not read item data (${r.status})`);
  const it = (await r.json())[id];
  if (!it) die(`no item ${id}`);
  return it;
}

// lockfile: per project (cwd) or per user (~/.skilo)
const lockPath = (user) => (user ? path.join(os.homedir(), '.skilo', 'skilo-lock.json') : path.join(process.cwd(), 'skilo-lock.json'));
const readLock = (user) => { try { return JSON.parse(fs.readFileSync(lockPath(user), 'utf8')); } catch { return { version: 1, items: {} }; } };
function writeLock(user, lock) {
  fs.mkdirSync(path.dirname(lockPath(user)), { recursive: true });
  fs.writeFileSync(lockPath(user), JSON.stringify(lock, null, 2) + '\n');
}

// refuse paths that leave the root or pass through a symlink
function safeTarget(root, rel) {
  const target = path.resolve(root, rel);
  if (!target.startsWith(path.resolve(root) + path.sep)) die(`refusing to write outside ${root}`);
  let p = path.resolve(root);
  for (const part of path.relative(root, target).split(path.sep)) {
    p = path.join(p, part);
    try { if (fs.lstatSync(p).isSymbolicLink()) die(`refusing to write through a symlink: ${p}`); } catch { /* does not exist yet */ }
  }
  return target;
}

async function confirm(q) {
  if (flags.yes) return true;
  if (!process.stdin.isTTY) die('no terminal to ask in: pass --yes to confirm, or --dry-run to only see the plan');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(`${q} [y/N] `)).trim().toLowerCase();
  rl.close();
  return a === 'y' || a === 'yes';
}

async function plan(id, tool, user) {
  const p = await mcp('get_install_plan', { id, tool, scope: user ? 'user' : 'project' });
  if (!p.installable) die(`${p.title}: ${p.reason}${p.steps_url ? `\n  Steps: ${p.steps_url}` : ''}`);
  const it = await item(id);
  if (!it.content || sha12(it.content) !== p.files[0].sha256_12) die('the file changed or did not match its published hash; try again later');
  if (!NAME_RE.test(it.name)) die(`unsafe skill name ${it.name}`);
  return { p, it };
}

async function install(id, { update = false } = {}) {
  const tool = flags.tool || die('pass --tool <id>, e.g. --tool claude-code (see `doctor` for the list)');
  const user = !!flags.user;
  const { p, it } = await plan(id, tool, user);
  const root = user ? os.homedir() : process.cwd();
  const rel = p.files[0].path.replace(/^~\//, '');
  const target = safeTarget(root, rel);
  const exists = fs.existsSync(target);
  const same = exists && fs.readFileSync(target, 'utf8') === it.content;
  out(`\n${p.title}  (${id})`);
  out(`  tool: ${p.tool} · compatibility: ${p.compatibility} · license: ${p.license} · scan: ${p.scan}`);
  if (p.warning) out(`  ! ${p.warning}`);
  out(`  source: ${p.source}`);
  out(`  will write: ${target}  (${p.files[0].bytes} bytes, sha256 ${p.files[0].sha256_12}…)`);
  if (same) { out('  already installed and up to date'); return; }
  if (exists) out(`  replaces an existing file (a backup goes to ${path.join(root, '.skilo-backup')})${flags.force || update ? '' : ' — pass --force to allow'}`);
  out('  nothing else is written and nothing is run.');
  if (flags['dry-run']) { out('\n(dry run: nothing written)'); return; }
  if (exists && !flags.force && !update) die('a different file is already there');
  if (!(await confirm('\nWrite this file?'))) { out('cancelled'); return; }
  if (exists) {
    const bdir = path.join(root, '.skilo-backup', new Date().toISOString().replace(/[:.]/g, '-'));
    fs.mkdirSync(bdir, { recursive: true });
    fs.copyFileSync(target, path.join(bdir, `${it.name}-SKILL.md`));
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, it.content, { flag: 'w' });
  const lock = readLock(user);
  lock.items[id] = { tool, path: rel, sha256_12: p.files[0].sha256_12, license: p.license, source: p.source, installed: new Date().toISOString() };
  writeLock(user, lock);
  out(`installed → ${target}`);
}

async function getPacks() {
  const r = await fetch(`${BASE}/hub/packs.json`);
  if (!r.ok) die(`could not read packs (${r.status})`);
  return r.json();
}

async function addPack(packId) {
  const tool = flags.tool || die('pass --tool <id>, e.g. --tool claude-code');
  const pk = (await getPacks()).find((x) => x.id === packId) || die(`no pack ${packId}; run \`packs\` to see them`);
  out(`\n${pk.en} pack — ${pk.items.length} skills for ${tool}`);
  const ok = [];
  for (const i of pk.items) {
    if (!i.x.includes(tool)) { out(`  - ${i.n}: not marked native or compatible with ${tool}, skipped`); continue; }
    ok.push(i); out(`  + ${i.n}  (${i.l}, scan: ${i.k})`);
  }
  if (!ok.length) die('nothing in this pack works with that tool');
  if (flags['dry-run']) { out('\n(dry run: nothing written)'); return; }
  if (!(await confirm(`\nShow and write these ${ok.length} skills one by one?`))) { out('cancelled'); return; }
  const prev = flags.yes; flags.yes = true;      // one confirmation for the pack; each file still shows its plan
  for (const i of ok) { try { await install(i.id); } catch (e) { out(`  ! ${i.n}: ${e.message}`); } }
  flags.yes = prev;
}

async function main() {
  switch (cmd) {
    case 'packs': {
      const ps = await getPacks();
      if (flags.json) return out(JSON.stringify(ps, null, 2));
      for (const p of ps) out(`${p.id.padEnd(16)} ${p.en} · ${p.items.length} skills — ${p.den}`);
      return out('\nInstall one: node skilo.mjs add-pack <id> --tool <tool>');
    }
    case 'add-pack': return addPack(args[0] || die('usage: add-pack <pack> --tool <tool>'));
    case 'search': {
      if (!args.length) die('usage: search <words> [--tool id] [--type skill]');
      const r = await mcp('search_resources', { query: args.join(' '), ...(flags.tool ? { tool: flags.tool } : {}), ...(flags.type ? { type: flags.type } : {}), limit: 15 });
      if (flags.json) return out(JSON.stringify(r, null, 2));
      if (!r.results.length) return out('nothing found');
      for (const x of r.results) out(`${x.id}\n  ${x.title} · ${x.type} · ${x.license} · scan ${x.scan}${x.has_text ? '' : ' · link only'}\n  ${x.description.slice(0, 110)}`);
      return;
    }
    case 'info': {
      const id = args[0] || die('usage: info <id>');
      const [r, s] = await Promise.all([mcp('get_resource', { id }), mcp('get_security_report', { id })]);
      if (flags.json) return out(JSON.stringify({ ...r, security: s }, null, 2));
      out(`${r.title || r.name}  (${r.type})\n${r.description}\n\nsource: ${r.source?.url}\nlicense: ${r.license?.spdx} · review: ${r.review}\nscan: ${s.status} — ${s.meaning}${s.findings.length ? `\n  findings: ${s.findings.join(', ')}` : ''}`);
      out(`works with: ${Object.entries(r.compat || {}).filter(([, v]) => v === 'native' || v === 'compatible').map(([k]) => k).join(', ') || 'see the page'}\npage: ${BASE}/i/${id}/`);
      return;
    }
    case 'add': return install(args[0] || die('usage: add <id> --tool <tool>'));
    case 'list': {
      const lock = readLock(!!flags.user);
      const ids = Object.keys(lock.items);
      if (!ids.length) return out(`nothing installed (${lockPath(!!flags.user)})`);
      for (const id of ids) out(`${id}\n  ${lock.items[id].tool} → ${lock.items[id].path}`);
      return;
    }
    case 'update': {
      const lock = readLock(!!flags.user);
      const ids = args.length ? args : Object.keys(lock.items);
      for (const id of ids) {
        const e = lock.items[id]; if (!e) { out(`${id}: not in the lockfile`); continue; }
        flags.tool = e.tool;
        await install(id, { update: true });
      }
      return;
    }
    case 'remove': {
      const user = !!flags.user; const id = args[0] || die('usage: remove <id>');
      const lock = readLock(user); const e = lock.items[id] || die(`${id} is not in ${lockPath(user)}`);
      const root = user ? os.homedir() : process.cwd();
      const target = safeTarget(root, e.path);
      out(`will remove ${target} (a backup is kept in .skilo-backup)`);
      if (flags['dry-run']) return;
      if (!(await confirm('Remove it?'))) return out('cancelled');
      if (fs.existsSync(target)) {
        const bdir = path.join(root, '.skilo-backup', new Date().toISOString().replace(/[:.]/g, '-'));
        fs.mkdirSync(bdir, { recursive: true });
        fs.copyFileSync(target, path.join(bdir, path.basename(path.dirname(target)) + '-SKILL.md'));
        fs.unlinkSync(target);
        try { fs.rmdirSync(path.dirname(target)); } catch { /* folder has other files */ }
      }
      delete lock.items[id]; writeLock(user, lock);
      return out('removed');
    }
    case 'doctor': {
      out(`skilo ${VERSION} · node ${process.version} · ${process.platform}`);
      if (Number(process.versions.node.split('.')[0]) < 18) out('! Node 18 or newer is needed');
      try { const r = await fetch(`${BASE}/hub/mcp/index.json`); const ix = await r.json(); out(`server: ${BASE} ok`); out(`tools: ${ix.tools.filter((t) => t.skills_dir).map((t) => `${t.id} (${t.skills_dir})`).join(', ')}`); } catch (e) { out(`! cannot reach ${BASE}: ${e.message}`); }
      for (const user of [false, true]) {
        const lock = readLock(user); const root = user ? os.homedir() : process.cwd();
        for (const [id, e] of Object.entries(lock.items)) {
          const f = path.join(root, e.path);
          const ok = fs.existsSync(f) && sha12(fs.readFileSync(f, 'utf8')) === e.sha256_12;
          out(`${ok ? 'ok ' : '!  '} ${id} → ${f}${ok ? '' : ' (missing or edited)'}`);
        }
      }
      return;
    }
    case '--version': case 'version': return out(VERSION);
    default:
      out(`skilo ${VERSION} — find and install AI skills from skilo.site\n\nUsage:\n  node skilo.mjs search <words> [--tool id] [--type skill]\n  node skilo.mjs info <id>\n  node skilo.mjs add <id> --tool <id> [--user] [--dry-run] [--yes] [--force]\n  node skilo.mjs packs | add-pack <pack> --tool <id>\n  node skilo.mjs list | update [id] | remove <id> | doctor\n\nNothing is written without your confirmation, and nothing from a skill is ever run.`);
  }
}
main().catch((e) => die(e.message));
