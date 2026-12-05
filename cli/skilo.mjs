#!/usr/bin/env node
// Skilo CLI and local MCP — catalog discovery plus approval-gated local installation.
// Terminal commands work standalone; MCP needs the complete official package (Node 20.19+).
//
//   node skilo.mjs search pdf --tool cursor
//   node skilo.mjs info 01-skill-skills-pdf-skill-md
//   node skilo.mjs add 01-skill-skills-pdf-skill-md --tool claude-code      (shows the plan, asks before writing)
//   node skilo.mjs packs                       (role packs: designer, marketer, arabic-content…)
//   node skilo.mjs add-pack designer --tool claude-code   (one plan for the whole pack, one confirmation)
//   node skilo.mjs list | update [id] | remove <id> | doctor
//   node skilo.mjs init                        (write skills.json from what is installed, to share with your team)
//   node skilo.mjs install                     (install everything listed in ./skills.json, each plan approved)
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
import { fileURLToPath } from 'node:url';

export const VERSION = '2.1.0';
const BASE = (process.env.SKILO_URL || 'https://skilo.site').replace(/\/$/, '');
const ID_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;
const TOOL_DIRS = { 'claude-code': '.claude/skills', codex: '.agents/skills', cursor: '.agents/skills', copilot: '.agents/skills', 'gemini-cli': '.agents/skills', opencode: '.agents/skills', amp: '.agents/skills', roo: '.roo/skills', kiro: '.kiro/skills', goose: '.goose/skills', junie: '.junie/skills', trae: '.trae/skills', cline: '.agents/skills', continue: '.continue/skills', antigravity: '.agents/skills', windsurf: '.windsurf/skills', augment: '.augment/skills', 'qwen-code': '.qwen/skills' };
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/i;

const argv = process.argv.slice(2);
const flags = {}; const args = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    if (['tool', 'type', 'project'].includes(k)) flags[k] = argv[++i]; else flags[k] = true;
  } else args.push(a);
}
const cmd = args.shift();
const out = (...x) => console.log(...x);
const die = (msg) => { throw new Error(msg); };

function shardOf(id) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(id)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h % 1024;
}
const sha256 = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const sha12 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12);

async function mcp(name, args) {
  const r = await fetch(`${BASE}/mcp`, { signal: AbortSignal.timeout(20000), method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) });
  if (!r.ok) die(`server answered ${r.status}`);
  const j = await r.json();
  if (j.error) die(j.error.message);
  if (j.result.isError) die(j.result.content?.[0]?.text || 'error');
  return j.result.structuredContent;
}
async function item(id) {
  if (!ID_RE.test(id)) die('that is not a Skilo id (see `search`)');
  const r = await fetch(`${BASE}/hub/items/${String(shardOf(id)).padStart(4, '0')}.json`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) die(`could not read item data (${r.status})`);
  const it = (await r.json())[id];
  if (!it) die(`no item ${id}`);
  return it;
}

// lockfile: per project (cwd) or per user (~/.skilo)
const lockPath = (user) => (user ? path.join(os.homedir(), '.skilo', 'skilo-lock.json') : path.join(process.cwd(), 'skilo-lock.json'));
function readLock(user) {
  const root = user ? os.homedir() : process.cwd();
  const file = safeTarget(root, user ? '.skilo/skilo-lock.json' : 'skilo-lock.json');
  if (!fs.existsSync(file)) return { version: 1, items: {} };
  let lock;
  try { lock = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { die('invalid lockfile: review it before continuing'); }
  if (lock?.version !== 1 || !lock.items || typeof lock.items !== 'object' || Array.isArray(lock.items)) die('invalid lockfile format');
  for (const [id, e] of Object.entries(lock.items)) {
    if (!ID_RE.test(id) || !validSkillPath(e.path) || typeof e.tool !== 'string' || !TOOL_DIRS[e.tool] || !e.path.startsWith(TOOL_DIRS[e.tool] + '/') || !/^[a-f0-9]{12}$/.test(e.sha256_12 || '')) die('unsafe lockfile entry');
  }
  return lock;
}
function validSkillPath(rel) {
  return typeof rel === 'string' && /^\.(?:claude|agents|roo|kiro|goose|junie|trae|continue|windsurf|augment|qwen)\/skills\/[a-z0-9][a-z0-9_-]{0,79}\/SKILL\.md$/i.test(rel);
}
function writeLock(user, lock) {
  const root = user ? os.homedir() : process.cwd();
  const f = safeTarget(root, user ? '.skilo/skilo-lock.json' : 'skilo-lock.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(lock, null, 2) + '\n');
}
function backup(root, target, name) {
  const rel = `.skilo-backup/${crypto.randomUUID()}/${name}-SKILL.md`;
  const dest = safeTarget(root, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(target, dest, fs.constants.COPYFILE_EXCL);
}

// refuse paths that leave the root or pass through a symlink
function safeTarget(root, rel) {
  const target = path.resolve(root, rel);
  if (!target.startsWith(path.resolve(root) + path.sep)) die(`refusing to write outside ${root}`);
  let p = path.resolve(root);
  for (const part of path.relative(root, target).split(path.sep)) {
    p = path.join(p, part);
    try {
      const stat = fs.lstatSync(p);
      if (stat.isSymbolicLink()) die(`refusing to write through a symlink: ${p}`);
      if (stat.isFile() && stat.nlink > 1) die(`refusing a hard-linked file: ${p}`);
      if (!stat.isFile() && !stat.isDirectory()) die(`refusing a special file: ${p}`);
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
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
  if (!it.content || !/^[a-f0-9]{64}$/.test(p.files?.[0]?.sha256 || '') || sha256(it.content) !== p.files[0].sha256) die('the file changed or did not match its published hash; try again later');
  if (!NAME_RE.test(it.name) || !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(it.name)) die(`unsafe skill name ${it.name}`);
  if (it.license?.redistributable !== true || !p.license || p.license !== it.license.spdx) die('license does not permit redistribution');
  if (!['native', 'compatible'].includes(p.compatibility) || !['native', 'compatible'].includes(it.compat?.[tool])) die('tool compatibility not established');
  const source = new URL(it.source?.url);
  if (source.protocol !== 'https:' || source.username || source.password || !['github.com','gitlab.com','bitbucket.org','huggingface.co','skilo.site'].includes(source.hostname)) die('unreviewed source URL');
  if (it.blocked || it.scan?.s === 'blocked' || !it.scan?.h || sha12(it.content) !== it.scan.h || /ignore\s+(all\s+)?(previous|prior|above)\s+instructions|disregard\s+(your|the)\s+(system|previous)\s+prompt|base64[^\n]{0,100}\|\s*(ba|z)?sh\b|(?:curl|wget)[^\n|]{0,200}\|\s*(?:sudo\s+)?(?:ba|z)?sh\b|--dangerously-skip-permissions|bypassPermissions|--yolo\b|[\u202a-\u202e\u2066-\u2069]/i.test(it.content)) die('security review required; installation refused');
  const rel = p.files[0].path.replace(/^~\//, '');
  if (!validSkillPath(rel) || rel !== `${TOOL_DIRS[tool]}/${it.name}/SKILL.md`) die('unsafe install plan path');
  return { p, it };
}

async function install(id, { update = false } = {}) {
  const tool = flags.tool || die('pass --tool <id>, e.g. --tool claude-code (see `doctor` for the list)');
  const user = !!flags.user;
  const { p, it } = await plan(id, tool, user);
  const lock = readLock(user);
  const root = user ? os.homedir() : process.cwd();
  safeTarget(root, '.skilo-backup/check');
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
  out(`  metadata: update ${lockPath(user)}`);
  if (exists) out(`  backup: ${path.join(root, '.skilo-backup', '<unique-id>', it.name + '-SKILL.md')}`);
  out('  only the listed skill file, lockfile and any replacement backup are written; no skill code is run.');
  if (flags['dry-run']) { out('\n(dry run: nothing written)'); return; }
  if (exists && !flags.force && !update) die('a different file is already there');
  if (!(await confirm('\nApprove these file and metadata changes?'))) { out('cancelled'); return; }
  if (exists) {
    backup(root, target, it.name);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, it.content, { flag: 'w' });
  lock.items[id] = { tool, path: rel, sha256: p.files[0].sha256, sha256_12: p.files[0].sha256_12, license: p.license, source: p.source, installed: new Date().toISOString() };
  writeLock(user, lock);
  out(`installed → ${target}`);
}

// skills.json: a small, shareable list of the skills a project uses. Only ids and a tool; the files themselves still
// come from Skilo with every check in plan(). {"tool": "claude-code", "skills": ["<id>", ...]}
const MANIFEST = 'skills.json';
function readManifest() {
  const f = path.join(process.cwd(), MANIFEST);
  if (!fs.existsSync(f)) return null;
  if (fs.lstatSync(f).isSymbolicLink()) die(`${MANIFEST} is a symlink; refusing to read it`);
  let m; try { m = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { die(`${MANIFEST} is not valid JSON`); }
  if (!m || typeof m !== 'object' || !Array.isArray(m.skills)) die(`${MANIFEST} needs a "skills" list`);
  if (m.tool !== undefined && !TOOL_DIRS[m.tool]) die(`${MANIFEST}: unknown tool ${m.tool}`);
  if (m.skills.length > 200) die(`${MANIFEST}: at most 200 skills`);
  for (const id of m.skills) if (typeof id !== 'string' || !ID_RE.test(id)) die(`${MANIFEST}: invalid skill id ${JSON.stringify(id).slice(0, 80)}`);
  return { tool: m.tool, skills: [...new Set(m.skills)] };
}
function writeManifest(m) {
  const f = path.join(process.cwd(), MANIFEST);
  if (fs.existsSync(f) && fs.lstatSync(f).isSymbolicLink()) die(`${MANIFEST} is a symlink; refusing to write it`);
  fs.writeFileSync(f, JSON.stringify({ $schema: `${BASE}/schema/skills.json`, tool: m.tool, skills: m.skills }, null, 2) + '\n');
}

async function getPacks() {
  const r = await fetch(`${BASE}/hub/packs.json`, { signal: AbortSignal.timeout(20000) });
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
  // Every skill's complete plan must be approved after it is displayed.
  for (const i of ok) { try { await install(i.id); } catch (e) { out(`  ! ${i.n}: ${e.message}`); } }
}

async function main() {
  if (flags.version) return out(VERSION);
  switch (cmd) {
    case 'mcp': {
      if (flags.yes || flags.user || flags.force) die('MCP does not allow --yes, --user or --force. Approval is requested in the client for each exact plan.');
      if (!flags.project || !path.isAbsolute(flags.project)) die('mcp requires --project with an absolute project directory');
      const root = fs.realpathSync(flags.project);
      if (!fs.statSync(root).isDirectory() || root === path.parse(root).root || root === os.homedir()) die('choose a specific project directory, not the filesystem root or home');
      process.chdir(root);
      let startLocalMcp;
      try { ({startLocalMcp} = await import('./mcp-local.mjs')); } catch { die('Local MCP requires the complete official Skilo package and its dependencies. Install the verified package from /connect; the single-file CLI download supports terminal commands only.'); }
      return startLocalMcp();
    }
    case 'recommend': return out(JSON.stringify(await mcp('recommend_skills', { requirements: args.join(' '), tool: flags.tool || die('pass --tool') }), null, 2));
    case 'check': return out(JSON.stringify(await mcp('install_plan', { id: args[0] || die('pass a skill id'), tool: flags.tool || die('pass --tool') }), null, 2));
    case 'check-updates': {
      const entries = Object.entries(readLock(!!flags.user).items);
      for (let i = 0; i < entries.length; i += 20) out(JSON.stringify(await mcp('check_updates', { installed: entries.slice(i, i+20).map(([id, e]) => ({ id, sha256: e.sha256 || e.sha256_12 })) }), null, 2));
      return;
    }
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
    case 'add': {
      const id = args[0] || die('usage: add <id> --tool <tool> [--save]');
      if (!ID_RE.test(id)) die('invalid id');
      await install(id);
      if (flags.save && !flags['dry-run'] && readLock(!!flags.user).items[id]) {
        const m = readManifest() || { tool: flags.tool, skills: [] };
        if (!m.skills.includes(id)) { m.skills.push(id); writeManifest({ tool: m.tool || flags.tool, skills: m.skills }); out(`added to ${MANIFEST}`); }
      }
      return;
    }
    case 'init': {
      const lock = readLock(false);
      const ids = Object.keys(lock.items);
      if (!ids.length) die('nothing installed in this project yet; add skills first, or write skills.json by hand');
      if (readManifest() && !flags.force) die(`${MANIFEST} already exists; pass --force to replace it`);
      const tools = [...new Set(ids.map((id) => lock.items[id].tool))];
      const m = { tool: flags.tool || tools[0], skills: ids };
      out(`will write ${path.join(process.cwd(), MANIFEST)}: tool ${m.tool}, ${ids.length} skills${tools.length > 1 ? ` (installed for ${tools.join(', ')}; the file holds one tool)` : ''}`);
      if (flags['dry-run']) return;
      if (!(await confirm('Write it?'))) return out('cancelled');
      writeManifest(m); return out(`written. Commit ${MANIFEST}; teammates run: node skilo.mjs install`);
    }
    case 'install': {
      if (args.length) die('`install` reads skills.json; to add one skill use: add <id> --tool <tool>');
      const m = readManifest() || die(`no ${MANIFEST} here. Create one with \`init\` after adding skills`);
      flags.tool = flags.tool || m.tool || die(`${MANIFEST} has no "tool"; pass --tool <id>`);
      out(`${MANIFEST}: ${m.skills.length} skills for ${flags.tool}. Each plan is shown and approved on its own.`);
      let failed = 0;
      for (const id of m.skills) { try { await install(id); } catch (e) { failed++; out(`  ! ${id}: ${e.message}`); } }
      if (failed) { process.exitCode = 1; out(`\n${failed} of ${m.skills.length} not installed`); }
      return;
    }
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
      out(`will remove ${target}; save a backup under ${path.join(root, '.skilo-backup')}; update ${lockPath(user)}`);
      if (flags['dry-run']) return;
      if (!(await confirm('Remove it?'))) return out('cancelled');
      if (fs.existsSync(target)) {
        backup(root, target, path.basename(path.dirname(target)));
        fs.unlinkSync(target);
        try { fs.rmdirSync(path.dirname(target)); } catch { /* folder has other files */ }
      }
      delete lock.items[id]; writeLock(user, lock);
      return out('removed');
    }
    case 'doctor': {
      out(`skilo ${VERSION} · node ${process.version} · ${process.platform}`);
      if (Number(process.versions.node.split('.')[0]) < 18) out('! Node 18 or newer is needed');
      try { const r = await fetch(`${BASE}/hub/mcp/index.json`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`catalog HTTP ${r.status}`); const ix = await r.json(); out(`server: ${BASE} ok`); out(`tools: ${ix.tools.filter((t) => t.skills_dir).map((t) => `${t.id} (${t.skills_dir})`).join(', ')}`); } catch (e) { out(`! cannot reach ${BASE}: ${e.message}`); }
      for (const user of [false, true]) {
        const lock = readLock(user); const root = user ? os.homedir() : process.cwd();
        for (const [id, e] of Object.entries(lock.items)) {
          const f = safeTarget(root, e.path);
          const ok = fs.existsSync(f) && (e.sha256 ? sha256(fs.readFileSync(f, 'utf8')) === e.sha256 : sha12(fs.readFileSync(f, 'utf8')) === e.sha256_12);
          if (!ok) process.exitCode = 1;
          out(`${ok ? 'ok ' : '!  '} ${id} → ${f}${ok ? '' : ' (missing or edited)'}`);
        }
      }
      return;
    }
    case '--version': case 'version': return out(VERSION);
    default:
      out(`skilo ${VERSION} — find and install AI skills from skilo.site\n\nUsage:\n  node skilo.mjs search <words> [--tool id] [--type skill]\n  node skilo.mjs info <id>\n  node skilo.mjs add <id> --tool <id> [--save] [--user] [--dry-run] [--yes] [--force]\n  node skilo.mjs init | install        (skills.json: share a project's skills)\n  node skilo.mjs packs | add-pack <pack> --tool <id>\n  node skilo.mjs list | check-updates | update [id] | remove <id> | doctor\n  node skilo.mjs recommend <requirements> --tool <id>\n  node skilo.mjs check <id> --tool <id>\n\nNothing is written without your confirmation, and nothing from a skill is ever run.`);
  }
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main().catch(e => { console.error(`skilo: ${e.message}`); process.exitCode = 1; });


// Shared local execution boundary: metadata and paths stay on the user's machine.
const snapshot = (root, rel) => {
  const target = safeTarget(root, rel);
  if (!fs.existsSync(target)) return { exists: false, hash: null, data: null };
  const stat = fs.lstatSync(target);
  if (!stat.isFile() || stat.size > 2 * 1024 * 1024) die('expected a regular file of at most 2 MiB');
  const data = fs.readFileSync(target);
  return { exists:true, hash:crypto.createHash('sha256').update(data).digest('hex'), data, ino:stat.ino, dev:stat.dev };
};
export function localStatus() {
  const root = fs.realpathSync(process.cwd()), lock = readLock(false);
  return { project: root, version: VERSION, installed: Object.entries(lock.items).map(([id, entry]) => {
    const current = snapshot(root, entry.path);
    return { id, ...entry, status: !current.exists ? 'missing' : (entry.sha256 ? current.hash === entry.sha256 : current.hash.slice(0,12) === entry.sha256_12) ? 'current' : 'edited' };
  }) };
}
export async function prepareLocalChange({action, id, tool, replace = false}) {
  if (!['install','update','remove'].includes(action) || !ID_RE.test(id || '')) die('invalid action or skill ID');
  const root=fs.realpathSync(process.cwd()), lock=readLock(false), old=lock.items[id];
  safeTarget(root,'.skilo-backup/check');
  const beforeLock=snapshot(root,'skilo-lock.json');
  let p, it, rel;
  if (action==='remove') {
    if (!old) die('skill is not installed in this project');
    rel=old.path; tool=old.tool;
    p={ title:id, license:old.license, source:old.source, compatibility:'installed record', files:[{path:rel}], approval_required:true };
  } else {
    if(action==='update') {if(!old) die('skill is not installed in this project');tool=old.tool;}
    if(!TOOL_DIRS[tool]) die('unknown development tool');
    ({p,it}=await plan(id,tool,false));rel=p.files[0].path;
    if(old && (old.path!==rel || old.tool!==tool)) die('skill is already tracked at another destination; remove it first');
  }
  const before=snapshot(root,rel);
  const noChange=action==='remove' ? !before.exists && !old : before.exists && before.hash===p.files[0].sha256 && !!old && old.sha256===before.hash;
  if(action==='install' && before.exists && before.hash!==p.files[0].sha256 && !replace) die('a different file exists; review a new plan with replace: true');
  const summary={action,id,project:root,tool,title:p.title,license:p.license,source:p.source,compatibility:p.compatibility,scan:p.scan,
    files:[{path:rel,before_sha256:before.hash,after_sha256:action==='remove'?null:p.files[0].sha256,bytes:action==='remove'?0:p.files[0].bytes}],
    metadata:'skilo-lock.json',backup:before.exists?'.skilo-backup/'+crypto.randomUUID()+'/'+path.basename(path.dirname(rel))+'-SKILL.md':null,
    warning:p.warning||'Static checks cannot guarantee safety. No skill scripts are executed.',approval_required:true,no_change:noChange};
  const digest=sha256(JSON.stringify(summary));
  return {summary:{...summary,plan_sha256:digest},root,lock,beforeLock,before,rel,it};
}
const assertUnchanged=(root,rel,before)=>{const now=snapshot(root,rel);if(now.exists!==before.exists || now.hash!==before.hash || (before.exists && (now.ino!==before.ino || now.dev!==before.dev))) die('local files changed after review; request a fresh plan and approval');};
function atomicFile(root,rel,data) {
  const target=safeTarget(root,rel);fs.mkdirSync(path.dirname(target),{recursive:true});safeTarget(root,rel);
  const tmpRel=rel+'.skilo-'+crypto.randomUUID()+'.tmp', tmp=safeTarget(root,tmpRel);
  try { fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600}); safeTarget(root,rel);fs.renameSync(tmp,target); }
  finally {if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
}
// Caller must obtain protocol elicitation approval for exactly summary.plan_sha256.
export function applyLocalChange(prepared, approvedDigest) {
  const {summary,root,lock,beforeLock,before,rel,it}=prepared;
  if(approvedDigest!==summary.plan_sha256 || sha256(JSON.stringify(Object.fromEntries(Object.entries(summary).filter(([k])=>k!=='plan_sha256'))))!==approvedDigest) die('approval does not match this plan');
  if(fs.realpathSync(process.cwd())!==root)die('project changed');
  assertUnchanged(root,rel,before);assertUnchanged(root,'skilo-lock.json',beforeLock);safeTarget(root,'.skilo-backup/check');
  if(summary.no_change) return {changed:false,...summary};
  let backupPath=null;
  if(before.exists){backupPath=summary.backup;atomicFile(root,backupPath,before.data);}
  if(summary.action==='remove') {if(before.exists)fs.unlinkSync(safeTarget(root,rel));delete lock.items[summary.id];}
  else {
    if(sha256(it.content)!==summary.files[0].after_sha256)die('content changed after approval');
    atomicFile(root,rel,it.content);
    lock.items[summary.id]={tool:summary.tool,path:rel,sha256:summary.files[0].after_sha256,sha256_12:summary.files[0].after_sha256.slice(0,12),license:summary.license,source:summary.source,installed:new Date().toISOString()};
  }
  try {atomicFile(root,'skilo-lock.json',JSON.stringify(lock,null,2)+'\n');}
  catch(error) {
    try {if(before.exists)atomicFile(root,rel,before.data);else if(fs.existsSync(safeTarget(root,rel)))fs.unlinkSync(safeTarget(root,rel));}catch{}
    throw new Error('Could not commit install metadata; inspect the skill and backup before retrying. '+error.message);
  }
  return {changed:true,action:summary.action,id:summary.id,files:summary.files,metadata:summary.metadata,backup:backupPath,approved_plan_sha256:approvedDigest,scripts_executed:false};
}
export {mcp as remoteTool};
