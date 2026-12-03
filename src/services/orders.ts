import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  runTransaction,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Order, OrderStatus, CartItem, DeliveryInfo, OrderItem } from '@/types';
import { generateOrderNumber } from '@/utils/helpers';

/**
 * ORDER MANAGEMENT SERVICE
 *
 * Uses a Firestore transaction to atomically verify product availability,
 * compute prices from trusted Firestore product records, decrement stock,
 * and persist the order.
 *
 * Security Note:
 * In commercial production, order creation and stock reservation must run
 * inside a trusted backend / Cloud Function using the Admin SDK so clients
 * cannot write to product stock or craft order totals.
 */
export async function createOrder(
  userId: string,
  items: CartItem[],
  customerInfo: DeliveryInfo
): Promise<string> {
  if (!items || items.length === 0) {
    throw new Error('Cart is empty');
  }

  if (
    !customerInfo.fullName?.trim() ||
    !customerInfo.phone?.trim() ||
    !customerInfo.address?.trim() ||
    !customerInfo.city?.trim()
  ) {
    throw new Error('Complete delivery details are required');
  }

  // Merge duplicate product lines and validate positive integer quantities
  const quantityByProductId = new Map<string, number>();
  for (const item of items) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      throw new Error(`Invalid quantity for "${item.product.name}"`);
    }
    quantityByProductId.set(
      item.product.id,
      (quantityByProductId.get(item.product.id) || 0) + qty
    );
  }

  const orderRef = doc(collection(db, 'orders'));
  const orderNumber = generateOrderNumber();
  const now = new Date().toISOString();

  await runTransaction(db, async (tx) => {
    const productIds = Array.from(quantityByProductId.keys());
    const productRefs = productIds.map((id) => doc(db, 'products', id));

    // All reads must happen before any writes in a Firestore transaction
    const productSnaps = await Promise.all(productRefs.map((ref) => tx.get(ref)));

    const validatedItems: OrderItem[] = [];
    let calculatedSubtotal = 0;

    for (let i = 0; i < productIds.length; i++) {
      const productId = productIds[i];
      const requestedQty = quantityByProductId.get(productId)!;
      const productSnap = productSnaps[i];

      if (!productSnap.exists()) {
        throw new Error(`Product "${productId}" is no longer available in store`);
      }

      const pData = productSnap.data();
      if (pData.active === false) {
        throw new Error(`Product "${pData.name}" is currently unavailable`);
      }

      const currentStock = Number(pData.stock ?? 0);
      if (currentStock < requestedQty) {
        throw new Error(
          `Insufficient stock for "${pData.name}". Available: ${currentStock}, requested: ${requestedQty}`
        );
      }

      const unitPrice = Number(pData.price);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw new Error(`Invalid price record for "${pData.name}"`);
      }

      validatedItems.push({
        productId,
        productName: pData.name || '',
        productNameAr: pData.nameAr || '',
        productImage: pData.images?.[0] || '',
        price: unitPrice,
        quantity: requestedQty,
      });

      calculatedSubtotal += unitPrice * requestedQty;

      // Atomically decrement stock inside the same transaction
      tx.update(productRefs[i], {
        stock: currentStock - requestedQty,
        updatedAt: serverTimestamp(),
      });
    }

    const newOrder: Order = {
      id: orderRef.id,
      userId,
      items: validatedItems,
      status: 'pending',
      customerInfo: {
        fullName: customerInfo.fullName.trim(),
        phone: customerInfo.phone.trim(),
        address: customerInfo.address.trim(),
        city: customerInfo.city.trim(),
        notes: customerInfo.notes?.trim() || '',
      },
      subtotal: calculatedSubtotal,
      total: calculatedSubtotal,
      notes: customerInfo.notes?.trim() || '',
      createdAt: now,
      updatedAt: now,
    };

    tx.set(orderRef, {
      ...newOrder,
      orderNumber,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return orderRef.id;
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    console.error('Error fetching user orders from Firestore:', err);
    return [];
  }
}

export async function getOrder(orderId: string): Promise<Order | null> {
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Order, 'id'>) };
    }
  } catch (err) {
    console.error('Error getting order:', err);
  }
  return null;
}

export async function getAllOrders(statusFilter?: OrderStatus): Promise<Order[]> {
  try {
    let q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    if (statusFilter) {
      q = query(collection(db, 'orders'), where('status', '==', statusFilter));
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch (err) {
    console.error('Error getting all orders:', err);
    try {
      const snap = await getDocs(collection(db, 'orders'));
      let list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
      if (statusFilter) {
        list = list.filter((o) => o.status === statusFilter);
      }
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch {
      return [];
    }
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const docRef = doc(db, 'orders', orderId);
  await updateDoc(docRef, {
    status,
    updatedAt: serverTimestamp(),
  });
}
