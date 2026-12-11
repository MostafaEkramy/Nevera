import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const TEST_MODE = __ENV.TEST_MODE || 'smoke';
const host = new URL(BASE_URL).hostname;
const localTarget = ['localhost', '127.0.0.1', '::1'].includes(host);

if (!localTarget && __ENV.ALLOW_EXTERNAL_TARGET !== 'true') {
  throw new Error('External targets are disabled. Set ALLOW_EXTERNAL_TARGET=true only for an authorized staging environment.');
}

const scenarios = {
  smoke: { executor: 'constant-vus', vus: 1, duration: '30s' },
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '5m', target: 100 },
      { duration: '5m', target: 500 },
      { duration: '5m', target: 1000 },
      { duration: '15m', target: 1000 },
      { duration: '5m', target: 0 },
    ],
    gracefulRampDown: '30s',
  },
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '5m', target: 1000 },
      { duration: '5m', target: 2000 },
      { duration: '5m', target: 5000 },
      { duration: '5m', target: 0 },
    ],
    gracefulRampDown: '30s',
  },
  spike: {
    executor: 'ramping-vus',
    startVUs: 100,
    stages: [
      { duration: '10s', target: 1000 },
      { duration: '5m', target: 1000 },
      { duration: '30s', target: 0 },
    ],
    gracefulRampDown: '30s',
  },
  soak: { executor: 'constant-vus', vus: 1000, duration: '4h' },
  recovery: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '5m', target: 1000 },
      { duration: '30s', target: 0 },
      { duration: '10s', target: 1000 },
      { duration: '5m', target: 1000 },
      { duration: '30s', target: 0 },
    ],
    gracefulRampDown: '30s',
  },
};

if (!scenarios[TEST_MODE]) {
  throw new Error(`Unknown TEST_MODE "${TEST_MODE}". Choose: ${Object.keys(scenarios).join(', ')}`);
}

export const options = {
  scenarios: { [TEST_MODE]: scenarios[TEST_MODE] },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

const routes = ['/', '/store', '/contact'];

export default function () {
  const route = routes[(__VU + __ITER) % routes.length];
  const response = http.get(`${BASE_URL}${route}`, { tags: { route } });
  check(response, {
    'SPA route responds with HTTP 200': (res) => res.status === 200,
    'HTML document is returned': (res) => (res.headers['Content-Type'] || '').includes('text/html'),
  });
  // One navigation per virtual user every ~15 seconds models an active browser
  // opening public pages. It does not simulate Firestore or WebRTC traffic.
  sleep(15);
}
