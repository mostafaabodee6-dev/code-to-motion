// Skilo assistant (cloudflare/assistant.js): the CopilotKit-compatible runtime endpoints, the AG-UI event
// stream, catalog grounding, the <think> filter, origin and size limits, and the fallbacks when Workers AI fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.js';
import { thinkFilter, fallbackAnswer, aiText, RUNTIME_INFO } from '../cloudflare/assistant.js';
import { ASSETS, FAKE_AI } from './serve.mjs';

const BASE = 'https://skilo.site';
const run = (body, { env = { ASSETS, AI: FAKE_AI }, origin = BASE, path = '/api/copilotkit/agent/default/run' } = {}) =>
  worker.fetch(new Request(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env, { waitUntil() {} });
const input = (text, extra = {}) => ({ threadId: 't1', runId: 'r1', messages: [{ id: 'm1', role: 'user', content: text }], tools: [], context: [], state: {}, forwardedProps: {}, ...extra });
const events = async (res) => (await res.text()).split('\n\n').filter((b) => b.startsWith('data: ')).map((b) => JSON.parse(b.slice(6)));
const textOf = (ev) => ev.filter((e) => e.type === 'TEXT_MESSAGE_CONTENT').map((e) => e.delta).join('');

test('info describes one agent in sse mode without cloud features', async () => {
  const r = await worker.fetch(new Request(BASE + '/api/copilotkit/info'), { ASSETS }, { waitUntil() {} });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.mode, 'sse'); assert.ok(j.agents.default); assert.equal(j.telemetryDisabled, true); assert.equal(j.threadEndpoints.list, false);
  assert.deepEqual(j, RUNTIME_INFO);
});

test('run streams a well-formed AG-UI sequence grounded in the catalog, without the think block', async () => {
  const r = await run(input('ابغى سكل يسوي عروض باوربوينت'));
  assert.match(r.headers.get('content-type'), /text\/event-stream/);
  const ev = await events(r);
  const types = ev.map((e) => e.type);
  assert.equal(types[0], 'RUN_STARTED'); assert.equal(types.at(-1), 'RUN_FINISHED');
  assert.ok(types.indexOf('TEXT_MESSAGE_START') < types.indexOf('TEXT_MESSAGE_CONTENT'));
  assert.ok(types.includes('TEXT_MESSAGE_END'));
  assert.ok(ev.filter((e) => e.type === 'TEXT_MESSAGE_CONTENT').every((e) => e.delta.length > 0), 'no empty deltas');
  const t = textOf(ev);
  assert.doesNotMatch(t, /think|planning/);
  assert.match(t, /https:\/\/skilo\.site\/i\/[a-z0-9-]+\//, 'links an item found in the catalog');
});

test('the system prompt lists only catalog results and the page the visitor is on', async () => {
  let seen;
  const AI = { async run(model, { messages }) { seen = messages; return FAKE_AI.run(model, { messages }); } };
  await events(await run(input('pdf', { context: [{ description: 'page', value: '/i/01-skill-skills-pdf-skill-md/ — PDF' }] }), { env: { ASSETS, AI } }));
  assert.equal(seen[0].role, 'system');
  assert.match(seen[0].content, /Recommend ONLY items from the catalog results/);
  assert.match(seen[0].content, /https:\/\/skilo\.site\/i\/01-skill-skills-pdf-skill-md\//);
  assert.match(seen.at(-1).content, /\/no_think$/);
});

test('other sites cannot use the endpoint; oversized and broken bodies are refused', async () => {
  assert.equal((await run(input('hi'), { origin: 'https://evil.example' })).status, 403);
  assert.equal((await run('{bad')).status, 400);
  assert.equal((await run(input('x'.repeat(60_000)))).status, 413);
});

test('falls back to a short note when Workers AI is missing or fails', async () => {
  const noAi = textOf(await events(await run(input('ملفات pdf'), { env: { ASSETS } })));
  assert.match(noAi, /المساعد مشغول/);
  const failing = { async run() { throw new Error('daily limit'); } };
  const ev = await events(await run(input('ملفات pdf'), { env: { ASSETS, AI: failing } }));
  const t = textOf(ev);
  // no model: the catalog matches still come back, as links to item pages
  assert.match(t, /المساعد مشغول/); assert.match(t, /\(https:\/\/skilo\.site\/i\/[a-z0-9-]+\/\)/); assert.equal(ev.at(-1).type, 'RUN_FINISHED');
  const en = textOf(await events(await run(input('pdf files'), { env: { ASSETS, AI: failing } })));
  assert.match(en, /closest matches/);
  assert.match(fallbackAnswer([], true), /ما لقيت نتائج/);
});

test('rate limit answers with a note instead of calling the model', async () => {
  let called = false;
  const env = { ASSETS, AI: { async run() { called = true; return FAKE_AI.run('', { messages: [{ content: '' }] }); } }, ASSISTANT_RATE_LIMITER: { limit: async () => ({ success: false }) } };
  assert.match(textOf(await events(await run(input('ملفات pdf'), { env }))), /انتظر دقيقة/);
  assert.match(textOf(await events(await run(input('pdf files'), { env }))), /Wait a minute/);
  assert.equal(called, false);
});

test('connect, stop and unknown agents', async () => {
  const c = await run(input(''), { path: '/api/copilotkit/agent/default/connect' });
  assert.equal(c.status, 200); assert.equal((await c.text()).trim(), '');
  assert.equal((await run(input(''), { path: '/api/copilotkit/agent/default/stop/t1' })).status, 200);
  assert.equal((await run(input('hi'), { path: '/api/copilotkit/agent/other/run' })).status, 404);
});

test('think filter handles tags split across chunks', () => {
  const f = thinkFilter();
  const out = ['Hel', 'lo <th', 'ink>secret', ' stuff</thi', 'nk> world', ' <b>ok</b>'].map((c) => f.push(c)).join('') + f.flush();
  assert.equal(out, 'Hello  world <b>ok</b>');
});

test('reads both Workers AI and OpenAI-style stream chunks', async () => {
  const enc = new TextEncoder();
  const s = new ReadableStream({ start(c) { c.enqueue(enc.encode('data: {"response":"a"}\n\ndata: {"choices":[{"delta":{"content":"b"}}]}\n')); c.enqueue(enc.encode('\ndata: [DONE]\n\n')); c.close(); } });
  const got = []; for await (const t of aiText(s)) got.push(t);
  assert.deepEqual(got, ['a', 'b']);
});

test('JSON that is not an object is refused instead of crashing', async () => {
  for (const body of ['null', '5', '"x"', '[]']) assert.equal((await run(body)).status, 400);
});
