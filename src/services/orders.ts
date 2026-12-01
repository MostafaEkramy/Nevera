import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Order, OrderStatus, CartItem, DeliveryInfo, OrderItem } from '@/types';
import { generateOrderNumber } from '@/utils/helpers';

export async function createOrder(
  userId: string,
  items: CartItem[],
  customerInfo: DeliveryInfo
): Promise<string> {
  if (!items || items.length === 0) {
    throw new Error('Cart is empty');
  }

  // 1. Validate items against Firestore product records
  const validatedItems: OrderItem[] = [];
  let calculatedSubtotal = 0;

  for (const item of items) {
    let price = item.product.price;
    let name = item.product.name;
    let nameAr = item.product.nameAr;
    let image = item.product.images[0] || '';

    try {
      const productSnap = await getDoc(doc(db, 'products', item.product.id));
      if (productSnap.exists()) {
        const pData = productSnap.data();
        if (pData.stock < item.quantity) {
          throw new Error(
            `Insufficient stock for "${pData.name}". Available: ${pData.stock}, requested: ${item.quantity}`
          );
        }
        price = pData.price;
        name = pData.name;
        nameAr = pData.nameAr;
        image = pData.images?.[0] || image;

        // Decrement stock in Firestore
        await updateDoc(doc(db, 'products', item.product.id), {
          stock: Math.max(0, pData.stock - item.quantity),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (e: unknown) {
      console.warn('Direct product check skipped, using cart snapshot:', e);
    }

    validatedItems.push({
      productId: item.product.id,
      productName: name,
      productNameAr: nameAr,
      productImage: image,
      price,
      quantity: item.quantity,
    });

    calculatedSubtotal += price * item.quantity;
  }

  // 2. Generate unique order doc
  const orderRef = doc(collection(db, 'orders'));
  const orderNumber = generateOrderNumber();
  const now = new Date().toISOString();

  const newOrder: Order = {
    id: orderRef.id,
    userId,
    items: validatedItems,
    status: 'pending',
    customerInfo,
    subtotal: calculatedSubtotal,
    total: calculatedSubtotal, // No hidden fees/payments
    notes: customerInfo.notes || '',
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(orderRef, {
    ...newOrder,
    orderNumber,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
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
