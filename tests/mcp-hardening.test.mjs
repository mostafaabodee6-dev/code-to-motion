// MCP hardening tests (node --test tests/mcp-hardening.test.mjs): malformed and hostile requests, fuzzed
// arguments for every tool, output schemas, protocol negotiation and a concurrent burst. The server must always
// answer with valid JSON-RPC (never a crash), keep errors inside the protocol, and stay read-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.js';
import { MCP_OUTPUT_SCHEMAS } from '../cloudflare/mcp.js';
import { ASSETS } from './serve.mjs';

const env = { ASSETS };
// each test request gets its own client address so the per-address rate limit (tested elsewhere) does not interfere
let n = 0;
const ID = '01-skill-skills-pdf-skill-md';
const raw = (body, headers = {}, method = 'POST') => worker.fetch(new Request('http://localhost/mcp', {
  method, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'cf-connecting-ip': `10.9.${(++n >> 8) & 255}.${n & 255}`, ...headers },
  body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined }), env, { waitUntil() {} });
const rpc = async (body, headers) => { const r = await raw(body, headers); return { status: r.status, json: r.status === 202 ? null : await r.json() }; };
const call = async (name, args) => (await rpc({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } })).json;
const tools = async () => (await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).json.result.tools;

// A small JSON Schema checker for the subset the server uses (type, required, properties, items, enum).
function check(schema, v, path = '$') {
  if (!schema) return [];
  const errs = [];
  const types = [].concat(schema.type || []);
  const kind = v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
  if (types.length && !types.some((t) => t === kind || (t === 'number' && kind === 'integer'))) return [`${path}: expected ${types} got ${kind}`];
  if (schema.enum && !schema.enum.includes(v)) errs.push(`${path}: ${JSON.stringify(v)} not in enum`);
  if (kind === 'object') {
    for (const k of schema.required || []) if (!(k in v)) errs.push(`${path}.${k}: missing`);
    for (const [k, s] of Object.entries(schema.properties || {})) if (k in v) errs.push(...check(s, v[k], `${path}.${k}`));
  }
  if (kind === 'array' && schema.items) v.forEach((x, i) => errs.push(...check(schema.items, x, `${path}[${i}]`)));
  return errs;
}

test('transport: wrong method, content type, protocol header, batches, bad envelopes', async () => {
  assert.equal((await raw(null, {}, 'PUT')).status, 405);
  assert.equal((await raw({ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await raw({ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'mcp-protocol-version': '1999-01-01' })).status, 400);
  for (const body of ['{', '[]', '[{"jsonrpc":"2.0","id":1,"method":"ping"}]', 'null', '"x"', '{"id":1,"method":"ping"}',
    '{"jsonrpc":"1.0","id":1,"method":"ping"}', '{"jsonrpc":"2.0","id":{"a":1},"method":"ping"}', '{"jsonrpc":"2.0","id":1.5,"method":"ping"}',
    '{"jsonrpc":"2.0","id":1,"method":42}']) {
    const r = await raw(body);
    assert.ok(r.status === 400 || r.status === 200, `${body} → ${r.status}`);
    const j = await r.json();
    assert.equal(j.jsonrpc, '2.0', body); assert.ok(j.error && typeof j.error.code === 'number', body);
  }
  const big = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_resources', arguments: { query: 'é'.repeat(9000) } } });
  assert.equal((await raw(big)).status, 413);
});

test('protocol: every supported version is echoed, unknown versions get the newest, ping works', async () => {
  for (const v of ['2025-11-25', '2025-06-18', '2025-03-26']) {
    const j = (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: v, capabilities: {}, clientInfo: { name: 't', version: '1' } } })).json;
    assert.equal(j.result.protocolVersion, v);
    assert.match(j.result.instructions, /untrusted/i);
  }
  const j = (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2030-01-01', capabilities: {}, clientInfo: { name: 't', version: '1' } } })).json;
  assert.equal(j.result.protocolVersion, '2025-11-25');
  assert.deepEqual((await rpc({ jsonrpc: '2.0', id: 'p', method: 'ping' })).json, { jsonrpc: '2.0', id: 'p', result: {} });
  assert.equal((await rpc({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } })).status, 202);
});

test('every tool is read-only, has an output schema, and its result matches it', async () => {
  const args = { search_resources: { query: 'pdf', limit: 3 }, search_skills: { query: 'react', limit: 3 }, search_agents: { query: 'code review', limit: 3 },
    search_prompts: { query: 'design', limit: 3 }, get_resource: { id: ID }, get_skill: { id: ID }, list_categories: {}, get_compatibility: { id: ID },
    check_compatibility: { id: ID }, get_security_report: { id: ID }, scan_skill: { id: ID }, get_install_plan: { id: ID, tool: 'claude-code' },
    install_plan: { id: ID, tool: 'cursor' }, recommend_skills: { tool: 'cursor', frameworks: ['React'], languages: ['TypeScript'] },
    check_updates: { installed: [{ id: ID, sha256: '0'.repeat(64) }] } };
  const list = await tools();
  assert.equal(list.length, Object.keys(args).length);
  for (const t of list) {
    assert.equal(t.annotations?.readOnlyHint, true, t.name);
    assert.ok(t.outputSchema?.type === 'object', `${t.name} has outputSchema`);
    assert.equal(t.inputSchema.additionalProperties, false, `${t.name} rejects unknown arguments`);
    const r = await call(t.name, args[t.name]);
    assert.equal(r.result.isError, false, t.name);
    assert.deepEqual(check(t.outputSchema, r.result.structuredContent), [], t.name);
    assert.deepEqual(JSON.parse(r.result.content[0].text), r.result.structuredContent, `${t.name} text mirrors structuredContent`);
  }
  // the schemas hold across many different searches and items, not just one
  for (const q of ['pdf', 'git', 'سكل عربي', 'figma', 'docker', 'test', 'video', 'excel', 'security', 'api']) {
    const r = await call('search_resources', { query: q, limit: 10 });
    assert.deepEqual(check(MCP_OUTPUT_SCHEMAS.search_resources, r.result.structuredContent), [], q);
    for (const x of r.result.structuredContent.results.slice(0, 3)) {
      for (const name of ['get_resource', 'get_security_report', 'get_compatibility']) {
        const g = await call(name, { id: x.id });
        assert.deepEqual(check(MCP_OUTPUT_SCHEMAS[name], g.result.structuredContent), [], `${name} ${x.id}`);
      }
      const p = await call('get_install_plan', { id: x.id, tool: 'claude-code' });
      if (!p.result.isError) assert.deepEqual(check(MCP_OUTPUT_SCHEMAS.get_install_plan, p.result.structuredContent), [], `plan ${x.id}`);
    }
  }
});

test('fuzz: hostile arguments to every tool give a tool error, never a crash', async () => {
  const hostile = [undefined, null, 1, 'x', [], { id: '../../etc/passwd' }, { id: ID, extra: 1 }, { query: '' }, { query: 'x'.repeat(201) },
    { query: { $ne: 1 } }, { id: 'A'.repeat(500) }, { id: '<script>' }, { id: '%2e%2e%2f' }, { id: ID, tool: '../../' }, { limit: -1, query: 'a' },
    { limit: 1e9, query: 'a' }, { query: 'a', type: 'virus' }, { installed: Array(50).fill({ id: ID, sha256: '0'.repeat(64) }) },
    { installed: [{ id: '../x', sha256: 'zz' }] }, { tool: 'cursor', frameworks: Array(30).fill('x') }, { cursor: 'not-a-cursor', query: 'a' }];
  for (const t of await tools()) {
    for (const a of hostile) {
      const { status, json } = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: t.name, arguments: a } });
      assert.equal(status, 200, `${t.name} ${JSON.stringify(a)?.slice(0, 60)}`);
      assert.ok(json.result || json.error, t.name);
      if (json.result?.isError === false) assert.deepEqual(check(t.outputSchema, json.result.structuredContent), [], `${t.name} accepted ${JSON.stringify(a)?.slice(0, 60)}`);
      assert.ok(!JSON.stringify(json).includes('root:x:0:0'), 'no file contents');
    }
  }
  const unknown = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'run_shell', arguments: { cmd: 'id' } } });
  assert.equal(unknown.json.error.code, -32602);
});

test('catalog text is returned as data: no tool result carries instructions to the client', async () => {
  // Whatever a skill file says, results are plain JSON fields; the server adds no "instructions" and never
  // echoes a request to call other tools.
  const r = await call('get_resource', { id: ID });
  const top = Object.keys(r.result.structuredContent);
  assert.ok(!top.includes('instructions') && !top.includes('system'), top.join(','));
  assert.equal(r.result.content.length, 1); assert.equal(r.result.content[0].type, 'text');
  const plan = await call('get_install_plan', { id: ID, tool: 'claude-code' });
  assert.equal(plan.result.structuredContent.approval_required, true, 'install plans always require the person to approve');
});

test('burst: 60 concurrent mixed calls all succeed with valid JSON-RPC', async () => {
  const jobs = Array.from({ length: 60 }, (_, i) => {
    const pick = i % 4;
    const [name, a] = pick === 0 ? ['search_resources', { query: ['pdf', 'git', 'react', 'video'][i % 4], limit: 5 }]
      : pick === 1 ? ['get_resource', { id: ID }] : pick === 2 ? ['get_security_report', { id: ID }] : ['list_categories', {}];
    return rpc({ jsonrpc: '2.0', id: i, method: 'tools/call', params: { name, arguments: a } });
  });
  const out = await Promise.all(jobs);
  out.forEach((r, i) => { assert.equal(r.status, 200); assert.equal(r.json.id, i); assert.equal(r.json.result.isError, false); });
});
