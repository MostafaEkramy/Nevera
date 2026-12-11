import { doc, writeBatch, type DocumentReference, type WriteBatch } from 'firebase/firestore';
import { db } from './firebase';
import { encodeVerificationFile } from '@/utils/verificationCodec';
import type { PharmacistVerificationKind, VerificationFileDescriptor } from '@/types';

export const verificationKinds = ['nationalId', 'syndicateCard', 'practiceLicense'] as const satisfies readonly PharmacistVerificationKind[];
export type VerificationFiles = Record<PharmacistVerificationKind, File>;
interface PreparedFile {
  kind: PharmacistVerificationKind;
  parts: string[];
  metadata: VerificationFileDescriptor;
}

export class VerificationFileError extends Error {
  readonly kind: PharmacistVerificationKind;

  constructor(kind: PharmacistVerificationKind) {
    super('Unable to prepare the verification document.');
    this.kind = kind;
  }
}

export async function prepareVerificationFiles(files: VerificationFiles | undefined) {
  const entries: PreparedFile[] = [];
  for (const kind of verificationKinds) {
    try {
      if (!files?.[kind]) throw new Error('Missing document');
      const { parts, ...metadata } = await encodeVerificationFile(files[kind]);
      entries.push({ kind, parts, metadata: { ...metadata, partCount: parts.length } });
    } catch {
      throw new VerificationFileError(kind);
    }
  }
  return entries;
}

// Eight full parts carry 4 MiB of Base64 text, leaving room for Firestore
// request metadata/indexes and for the application in the final commit.
const PARTS_PER_COMMIT = 8;

export async function addVerificationFiles(
  parent: DocumentReference,
  entries: PreparedFile[],
  finalBatch: WriteBatch,
  staged: DocumentReference[],
) {
  const chunks = entries.flatMap(({ kind, parts }) => parts.map((data, index) => ({
    ref: doc(parent, 'verificationChunks', kind + '-' + index),
    fields: { kind, index, data },
  })));
  for (let start = 0; start < chunks.length; start += PARTS_PER_COMMIT) {
    const group = chunks.slice(start, start + PARTS_PER_COMMIT);
    const last = start + group.length === chunks.length;
    const batch = last ? finalBatch : writeBatch(db);
    for (const chunk of group) batch.set(chunk.ref, chunk.fields);
    if (!last) {
      staged.push(...group.map(chunk => chunk.ref));
      await batch.commit();
    }
  }
  return Object.fromEntries(entries.map(entry => [entry.kind, entry.metadata]));
}

export async function removeStagedParts(refs: DocumentReference[]) {
  for (let start = 0; start < refs.length; start += PARTS_PER_COMMIT) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(start, start + PARTS_PER_COMMIT)) batch.delete(ref);
    await batch.commit();
  }
}
