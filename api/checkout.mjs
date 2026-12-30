import { getAuth } from 'firebase-admin/auth';
import { getAppCheck } from 'firebase-admin/app-check';
import { CheckoutError, placeOrder, validateCheckout } from '../server/checkout.mjs';
import { checkoutServices } from '../server/checkoutIdentity.mjs';

export default async function checkout(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return res.status(403).end();
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'])) return res.status(415).end();
  if (Number(req.headers['content-length']) > 24576) return res.status(413).end();
  const token = /^Bearer ([\w.-]{1,8192})$/.exec(req.headers.authorization)?.[1];
  if (!token) return res.status(401).end();
  try {
    const data = validateCheckout(req.body);
    const { app, db } = checkoutServices();
    if (process.env.CHECKOUT_APP_CHECK === 'true') {
      const proof = req.headers['x-firebase-appcheck'];
      if (typeof proof !== 'string' || !proof || proof.length > 8192) return res.status(403).end();
      const appToken = await getAppCheck(app).verifyToken(proof).catch(() => null);
      if (!appToken || appToken.appId !== process.env.VITE_FIREBASE_APP_ID) return res.status(403).end();
    }
    const identity = await getAuth(app).verifyIdToken(token, true).catch(() => null);
    if (!identity) return res.status(401).end();
    const id = await placeOrder(db, identity.uid, data);
    return res.status(200).json({ id });
  } catch (error) {
    return res.status(error instanceof CheckoutError ? error.status : 503).end();
  }
}
