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
