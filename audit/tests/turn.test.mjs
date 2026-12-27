import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import turn from '../../api/turn.js';
import { batchIceCandidates, createAudioPeer, fetchTurnServer } from '../../src/services/iceServers.ts';

const config = {
  VITE_FIREBASE_API_KEY: 'demo-key', VITE_FIREBASE_PROJECT_ID: 'demo-nevera',
  VITE_TURN_ENABLED: 'true', TURN_SHARED_SECRET: 'test-only-'.repeat(4),
  TURN_URLS: 'turn:relay.example:3478?transport=udp,turns:relay.example:5349?transport=tcp',
};

test('the coturn template ships without a credential or anonymous relay', () => {
  const template = readFileSync(new URL('../turnserver.conf.example', import.meta.url), 'utf8');
  assert.match(template, /^use-auth-secret$/m);
  assert.match(template, /^no-multicast-peers$/m);
  assert.match(template, /^total-quota=[1-9]\d*$/m);
  assert.match(template, /^denied-peer-ip=169\.254\.0\.0-169\.254\.255\.255$/m);
  assert.doesNotMatch(template, /^(static-auth-secret|no-auth|allow-loopback-peers|server-relay|web-admin|cli|user=)/m);
});

function setup(t, settings = {}) {
  const previous = process.env;
  process.env = { ...previous, ...config, ...settings };
  t.after(() => { process.env = previous; });

  const scenario = { uid: 'patient', status: 'inCall', disabled: false, auth: 200, firestore: 200 };
  const fetchMock = t.mock.method(globalThis, 'fetch', async url => {
    if (url.startsWith('https://identitytoolkit.googleapis.com/')) {
      return Response.json({ users: [{ localId: scenario.uid, disabled: scenario.disabled }] }, { status: scenario.auth });
    }
    return Response.json({ fields: {
      customerId: { stringValue: 'patient' }, pharmacistId: { stringValue: 'pharmacist' },
      status: { stringValue: scenario.status },
    } }, { status: scenario.firestore });
  });
  return { fetchMock, scenario };
}

const headers = { authorization: 'Bearer fake.token.test', 'content-type': 'application/json' };
async function call(changes = {}) {
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
    end() {},
  };
  await turn({ method: 'POST', headers, body: { consultationId: 'session1' }, ...changes }, res);
  assert.match(res.headers['Cache-Control'], /no-store/);
  return res;
}

test('disabled or malformed relay configuration does not contact Firebase', async t => {
  const { fetchMock } = setup(t, { VITE_TURN_ENABLED: 'false' });
  assert.equal((await call()).code, 503);
  process.env.VITE_TURN_ENABLED = 'true';
  for (const invalid of ['', 'turn:user:pass@relay.example', 'https://example.com', 'turns:relay.example:70000']) {
    process.env.TURN_URLS = invalid;
    assert.equal((await call()).code, 503);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('invalid and cross-site requests are rejected before token verification', async t => {
  const { fetchMock } = setup(t);
  assert.equal((await call({ method: 'GET' })).code, 405);
  assert.equal((await call({ headers: {} })).code, 401);
  assert.equal((await call({ headers: { ...headers, 'sec-fetch-site': 'cross-site' } })).code, 403);
  for (const id of ['../doc', 'a?mask=x', null, '', 'x'.repeat(129)]) {
    assert.equal((await call({ body: { consultationId: id } })).code, 400);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('only an active participant can get short-lived coturn credentials', async t => {
  const { fetchMock, scenario } = setup(t);
  const aliases = new Set();
  for (const uid of ['patient', 'pharmacist']) {
    scenario.uid = uid;
    const { code, data } = await call();
    assert.equal(code, 200);
    assert.deepEqual(data.urls, config.TURN_URLS.split(','));
    assert.match(data.username, /^\d+:[a-f0-9]{24}$/);
    const [expires, alias] = data.username.split(':');
    aliases.add(alias);
    assert.ok(Math.abs(Number(expires) - Date.now() / 1000 - 3600) < 2);
    assert.equal(data.credential, createHmac('sha1', config.TURN_SHARED_SECRET).update(data.username).digest('base64'));
    assert.doesNotMatch(JSON.stringify(data), /patient|pharmacist|session1|test-only|fake.token/);
  }
  assert.equal(aliases.size, 2);
  const [auth, doc] = fetchMock.mock.calls.map(c => c.arguments);
  assert.deepEqual(JSON.parse(auth[1].body), { idToken: 'fake.token.test' });
  assert.equal(doc[1].headers.Authorization, headers.authorization);
  assert.equal(doc[1].redirect, 'error');
  assert.equal(new URL(doc[0]).pathname, '/v1/projects/demo-nevera/databases/(default)/documents/consultations/session1');
  assert.deepEqual(new URL(doc[0]).searchParams.getAll('mask.fieldPaths'), ['status', 'customerId', 'pharmacistId']);
});

test('authorization fails closed on Firebase denial, unavailable services and unrelated users', async t => {
  const { fetchMock, scenario } = setup(t);
  const baseline = { ...scenario };
  for (const condition of [{ disabled: true }, { auth: 400 }, { uid: 'admin' }, { status: 'waiting' },
    { status: 'ended' }, { firestore: 403 }, { firestore: 404 }]) {
    Object.assign(scenario, baseline, condition);
    const res = await call({ body: { consultationId: 'session1', uid: 'patient' } });
    assert.equal(res.code, 403);
    assert.equal(res.data, undefined);
  }
  fetchMock.mock.mockImplementation(() => { throw new Error('timeout'); });
  assert.equal((await call()).code, 503);
});

test('the browser requests only a same-origin relay and gracefully handles bad responses', async t => {
  const relay = { urls: config.TURN_URLS.split(','), username: 'temp', credential: 'ephemeral' };
  const mockFetch = t.mock.method(globalThis, 'fetch', async () => Response.json(relay));
  const request = () => fetchTurnServer('session1', async () => 'id-token', new AbortController());
  assert.deepEqual(await request(), relay);
  const [url, params] = mockFetch.mock.calls[0].arguments;
  assert.equal(url, '/api/turn');
  assert.equal(params.mode, 'same-origin');
  assert.equal(params.redirect, 'error');
  assert.equal(params.cache, 'no-store');
  assert.equal(params.headers.Authorization, 'Bearer id-token');
  assert.deepEqual(JSON.parse(params.body), { consultationId: 'session1' });
  for (const response of [new Response('', { status: 403 }), new Response('<html>'),
    Response.json({ ...relay, urls: ['https://example.com'] })]) {
    mockFetch.mock.mockImplementation(async () => response);
    assert.equal(await request(), null);
  }
});

test('hangup and timeout cancel a stalled token refresh without sending late credentials', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  for (const hangUp of [true, false]) {
    const controller = new AbortController();
    let finish;
    const pending = fetchTurnServer('session1', () => new Promise(resolve => { finish = resolve; }), controller);
    if (hangUp) controller.abort();
    else t.mock.timers.tick(3500);
    assert.equal(await pending, null);
    finish('old-token');
    await Promise.resolve();
  }
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('TURN augments direct ICE and falls back to STUN on unsupported transports', t => {
  const original = globalThis.RTCPeerConnection;
  t.after(() => {
    if (original) globalThis.RTCPeerConnection = original;
    else delete globalThis.RTCPeerConnection;
  });
  globalThis.RTCPeerConnection = class {
    constructor({ iceServers }) {
      if (iceServers.at(-1)?.urls === 'turn:unsupported') throw new Error('unsupported');
      this.iceServers = iceServers;
    }
  };
  const stun = [{ urls: 'stun:example.com' }];
  const relay = { urls: 'turn:example.com' };
  assert.deepEqual(createAudioPeer(stun, relay).iceServers, [...stun, relay]);
  assert.deepEqual(createAudioPeer(stun, null).iceServers, stun);
  assert.deepEqual(createAudioPeer(stun, { urls: 'turn:unsupported' }).iceServers, stun);
  assert.equal(stun.length, 1);
});

test('ICE bursts flush together within 60 ms, flush on completion, and stop on hangup', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = [];
  const candidates = batchIceCandidates(batch => sent.push(batch));
  const first = { candidate: 'first' };
  const second = { candidate: 'second' };
  candidates.add(first);
  t.mock.timers.tick(45);
  candidates.add(second);
  assert.deepEqual(sent, []);
  t.mock.timers.tick(15);
  assert.deepEqual(sent, [[first, second]]);
  candidates.add(first);
  candidates.add(null);
  candidates.add(null);
  candidates.add(second);
  candidates.cancel();
  t.mock.timers.tick(100);
  assert.deepEqual(sent, [[first, second], [first]]);
});
