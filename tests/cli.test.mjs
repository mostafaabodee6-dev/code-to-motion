// Skilo CLI against the local server (run by tests/run_all.sh with SKILO_URL set): install, lockfile, hash check,
// symlink refusal, update, remove. Uses a temporary project folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CLI = path.resolve('cli/skilo.mjs');
const run = (args, cwd) => { try { return { ok: true, out: execFileSync('node', [CLI, ...args], { cwd, env: { ...process.env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { ok: false, out: String(e.stdout) + String(e.stderr) }; } };
const ID = '01-skill-skills-pdf-skill-md';

test('cli: search, dry run, install, list, doctor, remove', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-'));
  assert.match(run(['search', 'pdf'], dir).out, /skill/);
  const dry = run(['add', ID, '--tool', 'claude-code', '--dry-run'], dir);
  assert.ok(dry.ok); assert.ok(!fs.existsSync(path.join(dir, '.claude')));
  assert.equal(run(['add', ID, '--tool', 'claude-code'], dir).ok, false, 'no terminal and no --yes must not write');
  assert.ok(run(['add', ID, '--tool', 'claude-code', '--yes'], dir).ok);
  const f = path.join(dir, '.claude/skills/pdf/SKILL.md');
  assert.ok(fs.existsSync(f));
  const lock = JSON.parse(fs.readFileSync(path.join(dir, 'skilo-lock.json'), 'utf8'));
  assert.equal(lock.items[ID].path, '.claude/skills/pdf/SKILL.md');
  assert.match(run(['doctor'], dir).out, /ok +01-skill/);
  assert.ok(run(['remove', ID, '--yes'], dir).ok);
  assert.ok(!fs.existsSync(f));
});

test('cli: refuses symlinks and items without copied text', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-'));
  const evil = fs.mkdtempSync(path.join(os.tmpdir(), 'evil-'));
  fs.symlinkSync(evil, path.join(dir, '.agents'));
  const r = run(['add', ID, '--tool', 'cursor', '--yes'], dir);
  assert.equal(r.ok, false); assert.match(r.out, /symlink/);
  assert.equal(fs.readdirSync(evil).length, 0);
  const m = run(['add', '24-mcp-readme-md-art-culture-ahujasid-blender-mcp', '--tool', 'cursor', '--yes'], dir);
  assert.equal(m.ok, false);
  assert.equal(run(['add', '../../etc', '--tool', 'cursor', '--yes'], dir).ok, false);
});

test('cli: refuses tampered lock paths, symlinked lockfiles and backup directories', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-lock-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-outside-'));
  const victim = path.join(outside, 'victim.md'); fs.writeFileSync(victim, 'keep');
  const malicious = {version:1,items:{[ID]:{path:victim,tool:'cursor',sha256_12:'0'.repeat(12)}}};
  fs.writeFileSync(path.join(dir,'skilo-lock.json'),JSON.stringify(malicious));
  assert.equal(run(['remove',ID,'--yes'],dir).ok,false); assert.equal(fs.readFileSync(victim,'utf8'),'keep');
  fs.unlinkSync(path.join(dir,'skilo-lock.json'));
  fs.symlinkSync(victim,path.join(dir,'skilo-lock.json'));
  const result=run(['add',ID,'--tool','cursor','--yes'],dir);
  assert.equal(result.ok,false);assert.match(result.out,/symlink/);assert.equal(fs.readFileSync(victim,'utf8'),'keep');
  fs.unlinkSync(path.join(dir,'skilo-lock.json'));
  fs.symlinkSync(outside,path.join(dir,'.skilo-backup'));
  assert.equal(run(['add',ID,'--tool','cursor','--yes'],dir).ok,false);
  assert.equal(fs.existsSync(path.join(dir,'.agents')),false);
});

test('cli: update requires approval, verifies full hash and doctor detects edits', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-update-'));
  assert.ok(run(['add',ID,'--tool','claude-code','--yes'],dir).ok);
  const f=path.join(dir,'.claude/skills/pdf/SKILL.md');
  const lock=JSON.parse(fs.readFileSync(path.join(dir,'skilo-lock.json'),'utf8'));
  assert.match(lock.items[ID].sha256,/^[a-f0-9]{64}$/);
  fs.writeFileSync(f,'local changes');
  assert.equal(run(['update',ID],dir).ok,false);assert.equal(fs.readFileSync(f,'utf8'),'local changes');
  assert.equal(run(['doctor'],dir).ok,false);
  assert.ok(run(['update',ID,'--yes'],dir).ok);
  assert.notEqual(fs.readFileSync(f,'utf8'),'local changes');
  assert.match(run(['check-updates'],dir).out,/current/);
});


test('cli: documented Windsurf folder and metadata are included in the approval plan', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-windsurf-'));
  const dry=run(['add',ID,'--tool','windsurf','--dry-run'],dir);
  assert.ok(dry.ok,dry.out);assert.match(dry.out,/\.windsurf[/\\]skills/);assert.match(dry.out,/metadata: update .*skilo-lock.json/);
  assert.ok(!fs.existsSync(path.join(dir,'.windsurf')));
});


test('cli: hard-linked targets cannot overwrite files outside the approved skill folder', () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-hardlink-'));
  const outside=fs.mkdtempSync(path.join(os.tmpdir(),'skilo-hardlink-outside-'));
  const victim=path.join(outside,'keep.md');fs.writeFileSync(victim,'untouched');
  const skillDir=path.join(dir,'.claude/skills/pdf');fs.mkdirSync(skillDir,{recursive:true});
  fs.linkSync(victim,path.join(skillDir,'SKILL.md'));
  const result=run(['add',ID,'--tool','claude-code','--force','--yes'],dir);
  assert.equal(result.ok,false);assert.match(result.out,/hard-linked/);
  assert.equal(fs.readFileSync(victim,'utf8'),'untouched');
});

test('cli: skills.json — add --save, init, install on a fresh project, bad manifests refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-'));
  assert.ok(run(['add', ID, '--tool', 'claude-code', '--yes', '--save'], dir).ok);
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'skills.json'), 'utf8'));
  assert.deepEqual(m.skills, [ID]); assert.equal(m.tool, 'claude-code');
  assert.equal(run(['init', '--yes'], dir).ok, false, 'init must not replace an existing file without --force');
  const fresh = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-'));
  fs.copyFileSync(path.join(dir, 'skills.json'), path.join(fresh, 'skills.json'));
  assert.equal(run(['install'], fresh).ok, false, 'no terminal and no --yes must not write');
  assert.ok(!fs.existsSync(path.join(fresh, '.claude')));
  assert.ok(run(['install', '--yes'], fresh).ok);
  assert.ok(fs.existsSync(path.join(fresh, '.claude/skills/pdf/SKILL.md')));
  const bad = fs.mkdtempSync(path.join(os.tmpdir(), 'skilo-'));
  fs.writeFileSync(path.join(bad, 'skills.json'), JSON.stringify({ tool: 'claude-code', skills: ['../../etc'] }));
  assert.match(run(['install', '--yes'], bad).out, /invalid skill id/);
  fs.writeFileSync(path.join(bad, 'skills.json'), JSON.stringify({ tool: 'nope', skills: [ID] }));
  assert.match(run(['install', '--yes'], bad).out, /unknown tool/);
});
