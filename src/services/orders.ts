import { collection, doc, getDocFromServer, getDocsFromServer, query, where, orderBy, runTransaction, serverTimestamp, Timestamp, type DocumentSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { appCheckHeaders } from './appCheck';
import { logAdminAction } from './audit';
import { invalidateCatalog } from './catalogCache';
import type { Order, OrderStatus, CartItem, DeliveryInfo } from '@/types';

export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

// Retain a retry identifier, never the delivery address or token, through a reload.
const attempts = new Map<string, string>();
export async function createOrder(userId: string, items: CartItem[], customerInfo: DeliveryInfo): Promise<string> {
  const user = auth.currentUser;
  if (!user || user.uid !== userId || !items.length) throw new Error('checkout');
  const lines = items.map(({ product, quantity }) => ({ id: product.id, quantity, expectedPrice: product.price }));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([userId, lines, customerInfo])));
  const key = 'nevera:checkout:' + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  let requestId = attempts.get(key);
  try { requestId ??= sessionStorage.getItem(key) ?? undefined; } catch { /* private browser */ }
  requestId ??= crypto.randomUUID();
  attempts.set(key, requestId);
  try { sessionStorage.setItem(key, requestId); } catch { /* retain in memory */ }

  const response = await fetch('/api/checkout', {
    method: 'POST', cache: 'no-store', mode: 'same-origin', credentials: 'omit', redirect: 'error',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken(), ...await appCheckHeaders() },
    body: JSON.stringify({ requestId, lines, customerInfo }),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 409) invalidateCatalog();
  if (!response.ok) throw new Error(response.status === 409 ? 'changed' : response.status === 429 ? 'limited' : 'checkout');
  const { id } = await response.json();
  if (typeof id !== 'string' || !/^[a-f0-9]{40}$/.test(id)) throw new Error('checkout');
  attempts.delete(key);
  try { sessionStorage.removeItem(key); } catch { /* private browser */ }
  invalidateCatalog();
  return id;
}

export function toOrder(snap: DocumentSnapshot): Order {
  const data = snap.data()!;
  const iso = (v: unknown) => v instanceof Timestamp ? v.toDate().toISOString() : String(v ?? '');
  return { ...data, id: snap.id, createdAt: iso(data.createdAt), updatedAt: iso(data.updatedAt) } as Order;
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  const snap = await getDocsFromServer(query(collection(db, 'orders'), where('userId', '==', userId)));
  return snap.docs.map(toOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOrder(orderId: string): Promise<Order | null> {
  if (!orderId || orderId.includes('/')) return null;
  const snap = await getDocFromServer(doc(db, 'orders', orderId));
  return snap.exists() ? toOrder(snap) : null;
}

export async function getAllOrders(statusFilter?: OrderStatus): Promise<Order[]> {
  const orders = collection(db, 'orders');
  const snap = await getDocsFromServer(query(orders, statusFilter ? where('status', '==', statusFilter) : orderBy('createdAt', 'desc')));
  return snap.docs.map(toOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, expected?: OrderStatus): Promise<void> {
  const ref = doc(db, 'orders', orderId);
  await runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data()?.status as OrderStatus;
    if ((expected && expected !== current) || !nextStatuses[current]?.includes(status)) throw new Error('changed');
    tx.update(ref, { status, updatedAt: serverTimestamp() });
    logAdminAction(tx, 'order.status', orderId, status);
  });
}

// Deleting a record never implies a refund, a shipment recall or a stock adjustment.
export async function deleteOrder(order: Order): Promise<'deleted' | 'missing' | 'changed'> {
  if (!order.id || order.id.includes('/')) throw new Error('Invalid order identifier');
  const ref = doc(db, 'orders', order.id);
  return runTransaction<'deleted' | 'missing' | 'changed'>(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return 'missing';
    const current = toOrder(snap);
    if (current.userId !== order.userId || current.status !== order.status || current.total !== order.total ||
        current.createdAt !== order.createdAt || current.updatedAt !== order.updatedAt) return 'changed';
    tx.delete(ref);
    logAdminAction(tx, 'order.delete', order.id);
    return 'deleted';
  }).catch(async error => {
    // Rules can reject the second immutable event before Firestore retries a
    // simultaneous delete. Only an authorized server read can settle this case.
    if (error?.code !== 'permission-denied') throw error;
    if ((await getDocFromServer(ref)).exists()) throw error;
    return 'missing' as const;
  });
}
