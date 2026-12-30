import { collection, doc, serverTimestamp, writeBatch, type DocumentReference, type DocumentData, type WriteBatch } from 'firebase/firestore';
import { auth, db } from './firebase';

type Action = 'account.role' | 'account.status' | 'account.delete' | 'pharmacist.review'
  | 'product.create' | 'product.update' | 'product.delete' | 'stock.update'
  | 'order.status' | 'order.delete' | 'consultation.delete' | 'doctor.delete'
  | 'brand.delete' | 'category.delete' | 'intake.read';

// Keep only identifiers and the type of action. Never include order contents,
// customer details, files, credentials or consultation notes.
type EventWriter = { set(ref: DocumentReference, data: DocumentData): unknown };
export function logAdminAction(batch: EventWriter, action: Action, target: string, status?: string) {
  const actor = auth.currentUser?.uid;
  if (!actor) throw new Error('Sign-in required');
  const events = collection(db, 'adminEvents');
  const ref = action === 'order.delete' ? doc(events, 'order-delete-' + target)
    : action === 'order.status' ? doc(events, 'order-status-' + target + '-' + status) : doc(events);
  batch.set(ref, { actor, action, target, at: serverTimestamp() });
}

export async function auditedWrite(action: Action, target: string, write: (batch: WriteBatch) => void) {
  const batch = writeBatch(db);
  write(batch);
  logAdminAction(batch, action, target);
  await batch.commit();
}
