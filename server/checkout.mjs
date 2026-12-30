import { createHash } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

export class CheckoutError extends Error {
  constructor(status) {
    super('Checkout unavailable');
    this.status = status;
  }
}

function check(condition, status = 400) {
  if (!condition) throw new CheckoutError(status);
}

const shape = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every(key => keys.includes(key));

function text(value, max, min = 1) {
  check(typeof value === 'string' && value.trim().length >= min && value.length <= max);
  return value.trim();
}

function cents(price, status) {
  check(typeof price === 'number' && Number.isFinite(price) && price > 0 &&
    Math.abs(Math.round(price * 100) - price * 100) < 0.000001, status);
  const value = Math.round(price * 100);
  check(Number.isSafeInteger(value) && value > 0, status);
  return value;
}

export function validateCheckout(body) {
  check(shape(body, ['requestId', 'lines', 'customerInfo']));
  const { requestId, lines, customerInfo: c } = body;
  check(typeof requestId === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId));
  check(shape(c, ['fullName', 'phone', 'address', 'city', 'notes']));
  const customerInfo = {
    fullName: text(c.fullName, 120), phone: text(c.phone, 32, 8), address: text(c.address, 500),
    city: text(c.city, 100), notes: text(c.notes ?? '', 1000, 0),
  };
  check(/^\+?[\d ()-]+$/.test(customerInfo.phone) && /^\d{8,15}$/.test(customerInfo.phone.replace(/\D/g, '')));
  check(Array.isArray(lines) && lines.length >= 1 && lines.length <= 50);
  const seen = new Set();
  const items = lines.map(line => {
    check(shape(line, ['id', 'quantity', 'expectedPrice']));
    const { id, quantity } = line;
    check(typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id) && !seen.has(id));
    seen.add(id);
    check(Number.isSafeInteger(quantity) && quantity > 0);
    return { id, quantity, expectedCents: cents(line.expectedPrice, 400) };
  });
  return { requestId, items, customerInfo };
}

const hash = value => createHash('sha256').update(value).digest('hex');

// Caller identity must come from verifyIdToken. Admin SDK bypasses Firestore
// rules, so re-read the active site profile and prices inside the transaction.
export async function placeOrder(db, uid, { requestId, items, customerInfo }) {
  check(typeof uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(uid), 403);
  const id = hash(JSON.stringify([uid, requestId])).slice(0, 40);
  const order = db.doc('orders/' + id);
  const limit = db.doc('checkoutLimits/' + uid);
  const fingerprint = hash(JSON.stringify([items, customerInfo]));
  return db.runTransaction(async tx => {
    const [profile, existing, deleted, usage] = await tx.getAll(
      db.doc('users/' + uid), order, db.doc('adminEvents/order-delete-' + id), limit
    );
    check(profile.exists && profile.get('disabled') === false, 403);
    check(!deleted.exists, 409);
    if (existing.exists) {
      check(existing.get('userId') === uid && existing.get('fingerprint') === fingerprint, 409);
      return id;
    }
    const now = Date.now();
    const recent = (usage.data()?.times || []).filter(time => time > now - 60000);
    check(recent.length < 5, 429);
    const products = await tx.getAll(...items.map(item => db.doc('products/' + item.id)),
      { fieldMask: ['active', 'stock', 'price', 'name', 'nameAr'] });
    let total = 0;
    const rows = products.map((product, i) => {
      const { id: productId, quantity, expectedCents } = items[i];
      const data = product.data();
      check(data?.active === true && Number.isSafeInteger(data.stock) && data.stock >= quantity, 409);
      const unit = cents(data.price, 409);
      check(unit === expectedCents, 409);
      total += unit * quantity;
      check(Number.isSafeInteger(total), 409);
      tx.update(product.ref, { stock: data.stock - quantity, updatedAt: FieldValue.serverTimestamp() });
      return {
        productId, quantity, price: unit / 100,
        productName: String(data.name || '').slice(0, 300), productNameAr: String(data.nameAr || '').slice(0, 300),
        productImage: '/api/product-thumb?id=' + productId,
      };
    });
    tx.create(order, {
      id, orderNumber: 'NEV-' + id.slice(0, 12).toUpperCase(), userId: uid, items: rows,
      customerInfo, notes: customerInfo.notes, fingerprint, total: total / 100, subtotal: total / 100,
      status: 'pending', createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(limit, { times: [...recent, now], expiresAt: Timestamp.fromMillis(now + 60000) });
    return id;
  }, { maxAttempts: 4 });
}
