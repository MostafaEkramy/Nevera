import { createHmac } from 'node:crypto';

function validRelay(url) {
  const match = /^(turns?):([a-zA-Z0-9.-]{1,253})(?::([1-9]\d{0,4}))?(?:\?transport=(udp|tcp))?$/.exec(url);
  return match && (!match[3] || Number(match[3]) <= 65535) && !(match[1] === 'turns' && match[4] === 'udp');
}

// Use Firebase's verified identity, never a UID supplied by the browser.
async function participant(token, id, project, key) {
  const options = { signal: AbortSignal.timeout(2500), redirect: 'error', cache: 'no-store' };
  const auth = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(key) + '&fields=users(localId,disabled)',
    {
      ...options,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    }
  );
  if (!auth.ok) return null;
  const user = (await auth.json()).users?.[0];
  if (typeof user?.localId !== 'string' || !user.localId || user.disabled) return null;

  // Firestore enforces the existing rules with the caller's own token.
  const path = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/consultations/${id}`;
  const call = await fetch(path + '?mask.fieldPaths=status&mask.fieldPaths=customerId&mask.fieldPaths=pharmacistId', {
    ...options,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!call.ok) return null;
  const { fields } = await call.json();
  const customer = fields?.customerId?.stringValue;
  const pharmacist = fields?.pharmacistId?.stringValue;
  if (fields?.status?.stringValue !== 'inCall' || !customer || !pharmacist) return null;
  return user.localId === customer || user.localId === pharmacist ? user.localId : null;
}

export default async function turn(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const { TURN_SHARED_SECRET: secret, VITE_FIREBASE_PROJECT_ID: project, VITE_FIREBASE_API_KEY: key } = process.env;
  const urls = (process.env.TURN_URLS || '').split(',').map(url => url.trim());
  if (process.env.VITE_TURN_ENABLED !== 'true' || !key || !project || !/^[a-z0-9-]+$/.test(project) ||
      !secret || secret.trim().length < 32 || urls.length > 4 || !urls.every(validRelay)) {
    return res.status(503).end();
  }

  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return res.status(403).end();
  const token = /^Bearer ([\w.-]{1,8192})$/.exec(req.headers.authorization)?.[1];
  if (!token) return res.status(401).end();
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'])) return res.status(415).end();
  if (Number(req.headers['content-length']) > 512) return res.status(413).end();
  let id;
  try {
    id = req.body?.consultationId;
  } catch {
    return res.status(400).end();
  }
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return res.status(400).end();

  try {
    const uid = await participant(token, id, project, key);
    if (!uid) return res.status(403).end();
    // coturn REST credentials. Avoid exposing the user's or consultation's ID to the relay.
    const alias = createHmac('sha256', secret).update(`relay:${id}:${uid}`).digest('hex').slice(0, 24);
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const username = `${expires}:${alias}`;
    const credential = createHmac('sha1', secret).update(username).digest('base64');
    return res.status(200).json({ urls, username, credential });
  } catch {
    return res.status(503).end();
  }
}
