import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { beforeEach } from 'node:test';
import { services } from './fixtures/editorServices.js';
import { catalogStorageKey, contentPublicView } from '../functions/contentStore.js';
import { STATIC_SCENARIOS, STATIC_SERIES } from '../functions/scenarioSeed.js';

// Load the real handlers and catalogue logic. Only replace identity and Blobs
// in this test process. The GitHub client uses a per-test fetch mock below.
const fixture = new URL('./fixtures/editorServices.js', import.meta.url).href;
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === './auth.js' || specifier === '@netlify/blobs') {
      return { url: fixture, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const [sync, history, publish, rankings] = await Promise.all(
  ['content-sync', 'content-history', 'content-publish', 'rankings']
    .map(async name => (await import('../functions/editor-' + name + '.js')).default),
).finally(() => hooks.deregister());

const baseSha = 'a'.repeat(40);
const kind = 'scenarios';
const id = 'draft-one';
const key = kind + '/' + id;
const items = [{ kind, id, revision: 3 }];
const selection = { baseSha, items };
const saved = { ...STATIC_SCENARIOS[0], id, name: 'Previous version', published: false };
const other = { ...saved, id: 'private-two' };
const restore = { kind, id, expectedRevision: 3, targetRevision: 2 };
let userNumber = 0;
let network;

function request(body) {
  const options = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) };
  return new Request('https://example.test/editor?kind=scenarios&id=draft-one&preview=1', options);
}

beforeEach(t => {
  const token = process.env.GITHUB_CONTENT_SYNC_TOKEN;
  process.env.GITHUB_CONTENT_SYNC_TOKEN = 'test-only';
  t.after(() => {
    if (token === undefined) delete process.env.GITHUB_CONTENT_SYNC_TOKEN;
    else process.env.GITHUB_CONTENT_SYNC_TOKEN = token;
  });
  Object.assign(services, {
    admin: { email: 'admin@example.test', providerUserId: String(++userNumber) },
    reject: false, opened: [], writes: 0, key: catalogStorageKey(),
    catalog: {
      schema: 3, baseline: { scenarios: STATIC_SCENARIOS, series: STATIC_SERIES },
      scenarios: [...STATIC_SCENARIOS, { ...saved, name: 'New version' }, other], series: STATIC_SERIES,
      publishedScenarios: STATIC_SCENARIOS, publishedSeries: STATIC_SERIES,
      revisions: { [key]: 3 }, publishedRevisions: {},
      conflicts: { scenarios: {}, series: {} },
      history: [{ kind, id, revision: 2, before: null, after: saved }],
    },
  });
  network = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network access'); });
});

for (const [name, handler] of [['export', sync], ['history', history], ['publication', publish]]) {
  test(name + ' rejects sign-in failure and open-editor fallback before storage', async () => {
    for (const body of handler === publish ? [selection] : [undefined, selection]) {
      services.reject = true;
      assert.equal((await handler(request(body))).status, 401);
      services.reject = false;
      services.admin = null;
      assert.equal((await handler(request(body))).status, 403);
    }
    assert.deepEqual(services.opened, []);
    assert.equal(network.mock.callCount(), 0);
  });
}

test('missing export configuration fails before contacting GitHub', async () => {
  delete process.env.GITHUB_CONTENT_SYNC_TOKEN;
  for (const body of [undefined, selection]) assert.equal((await sync(request(body))).status, 503);
  assert.equal(network.mock.callCount(), 0);
  assert.deepEqual(services.opened, []);
});

test('export checks selection, preview SHA, item revision and recorded conflicts locally', async () => {
  for (const [body, status] of [
    [{ baseSha, items: [] }, 400], [{ items }, 428], [{ items, baseSha: 'bad' }, 428],
    [{ baseSha, items: [{ ...items[0], revision: 2 }] }, 409],
  ]) assert.equal((await sync(request(body))).status, status);
  services.catalog.conflicts.scenarios[id] = ['name'];
  assert.equal((await sync(request(selection))).status, 409);
  assert.equal(network.mock.callCount(), 0);
  assert.equal(services.writes, 0);
});

test('a moved staging branch only permits a single read of its current ref', async () => {
  network.mock.mockImplementation(async () => Response.json({ object: { sha: 'b'.repeat(40) } }));
  assert.equal((await sync(request(selection))).status, 409);
  assert.equal(network.mock.callCount(), 1);
  const [url, options] = network.mock.calls[0].arguments;
  assert.match(url, /\/git\/ref\/heads\/staging$/);
  assert.equal(options.method ?? 'GET', 'GET');
  assert.equal(services.writes, 0);
});

test('export writes only the selected draft and opens a staging PR in the fake service', async () => {
  const writes = [];
  network.mock.mockImplementation(async (url, options) => {
    if (url.endsWith('/git/ref/heads/staging')) return Response.json({ object: { sha: baseSha } });
    if (url.includes('/contents/')) return new Response(null, { status: 404 });
    if (url.endsWith('/git/commits/' + baseSha)) return Response.json({ tree: { sha: 'base-tree' } });
    if (options.method !== 'POST') throw new Error('Unexpected GitHub read');
    writes.push([url.split('/').at(-1), JSON.parse(options.body)]);
    return Response.json({ sha: 'new', html_url: 'https://example.test/pull/1' });
  });
  assert.equal((await sync(request(selection))).status, 201);
  assert.deepEqual(writes.map(([action]) => action), ['trees', 'commits', 'refs', 'pulls']);
  assert.deepEqual(writes[0][1].tree.map(item => item.path), ['client/src/scenarios/draft-one.json']);
  assert.equal(writes[3][1].base, 'staging');
  assert.equal(services.writes, 0);
});

test('history hides draft bodies, rejects stale restores and creates a new draft revision', async () => {
  const response = await history(request());
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).changes, [{ kind, id, revision: 2, canRestore: true }]);
  assert.equal((await history(request({ ...restore, targetRevision: 1 }))).status, 404);
  assert.equal((await history(request({ ...restore, expectedRevision: 2 }))).status, 409);
  assert.equal(services.writes, 0);
  const restored = await history(request(restore));
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).revision, 4);
  assert.equal(services.writes, 1);
  assert.equal(services.catalog.scenarios.find(item => item.id === id).name, saved.name);
  assert.ok(!services.catalog.publishedScenarios.some(item => item.id === id));
});

test('ranking targets use the published copy even after disabling its draft', async () => {
  const live = STATIC_SCENARIOS.find(item => item.published !== false);
  services.catalog.scenarios = [{ ...live, published: false }, { ...other, published: true }];
  const result = await rankings(request());
  assert.equal(result.status, 200);
  const { puzzles } = await result.json();
  assert.ok(puzzles.some(item => item.id === live.id && item.name === live.name));
  assert.ok(!puzzles.some(item => item.id === other.id));
  assert.equal(services.writes, 0);
});

test('a disabled item in an old published snapshot stays out of public views and series', () => {
  const visible = { ...other, published: true };
  const result = contentPublicView({
    publishedScenarios: [saved, visible],
    publishedSeries: [
      { ...STATIC_SERIES[0], id: 'hidden', published: false },
      { ...STATIC_SERIES[0], id: 'live', published: true, scenarioIds: [id, visible.id] },
    ],
  });
  assert.deepEqual(result.scenarios.map(item => item.id), [visible.id]);
  assert.deepEqual(result.series.map(item => [item.id, item.scenarioIds]), [['live', [visible.id]]]);
});

test('moving a puzzle between series explains which publication must happen first', async () => {
  const live = STATIC_SERIES.find(item => item.published !== false && item.scenarioIds.length);
  const draft = { ...live, id: 'destination', name: 'Next series' };
  services.catalog.series = [draft];
  const response = await publish(request({
    kind: 'series', id: draft.id, expectedRevision: 0, expectedPublishedRevision: 0,
  }));
  assert.equal(response.status, 409);
  const { errors } = await response.json();
  assert.ok(errors[0].includes(live.name));
  assert.match(errors[0], /publish that series before publishing Next series/);
  assert.equal(services.writes, 0);
});

for (const [name, handler, body, budget, status] of [
  ['export', sync, { items }, 5, 428],
  ['history', history, {}, 20, 400],
  ['publish', publish, {}, 20, 400],
]) {
  test(name + ' limits bursts before storage and gives each administrator a separate allowance', async () => {
    for (let n = 0; n < budget; n++) assert.equal((await handler(request(body))).status, status);
    const opened = services.opened.length;
    const response = await handler(request(body));
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get('retry-after')) > 0);
    assert.equal(services.opened.length, opened);
    services.admin = { email: 'second@example.test' };
    assert.equal((await handler(request(body))).status, status);
    assert.equal(services.writes, 0);
    assert.equal(network.mock.callCount(), 0);
  });
}
