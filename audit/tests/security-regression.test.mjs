import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const firestore = read('firestore.rules');
const storage = read('storage.rules');
const rtdb = read('database.rules.json');
const consultations = read('src/services/consultations.ts');
const auth = read('src/services/auth.ts');
const vercel = read('vercel.json');

function block(source, open, close) {
  const start = source.indexOf(open);
  const end = source.indexOf(close, start + open.length);
  assert.notEqual(start, -1, `Missing section ${open}`);
  assert.notEqual(end, -1, `Missing section close ${close}`);
  return source.slice(start, end);
}

test('admin privileges use a trusted claim or a verified primary account only', () => {
  assert.match(firestore, /request\.auth\.token\.get\('admin', false\) == true/);
  assert.match(firestore, /request\.auth\.token\.get\('email_verified', false\) == true/);
  assert.doesNotMatch(firestore, /getUserData\(\)\.role\s*==\s*'admin'/);
  assert.match(auth, /role === 'pharmacist'[\s\S]*?\? 'pharmacist'[\s\S]*?: 'customer'/);
});

test('user documents are private and self updates cannot alter identity or role', () => {
  const users = block(firestore, 'match /users/{userId}', 'match /customerProfiles');
  assert.match(users, /allow read: if isIdentityOwner\(userId\) \|\| isAdmin\(\)/);
  assert.doesNotMatch(users, /resource\.data\.role\s*==\s*'pharmacist'/);
  assert.match(users, /hasOnly\(\[[\s\S]*'displayName', 'phone', 'photoURL', 'updatedAt'/);
  assert.match(users, /request\.resource\.data\.role in \['customer', 'pharmacist'\]/);
});

test('waiting consultations do not expose patient identity or clinical details', () => {
  const consultationsBlock = block(firestore, 'match /consultations/{consultationId}', 'match /consultationPrivateData');
  const privateDataBlock = block(firestore, 'match /consultationPrivateData', 'match /callSignaling');
  assert.match(consultationsBlock, /request\.resource\.data\.customerName == 'Client'/);
  assert.doesNotMatch(consultationsBlock, /customerIntake|customerSkinSummary/);
  assert.match(consultationsBlock, /resource\.data\.queueVersion == 2/);
  assert.match(privateDataBlock, /customerSkinSummary/);
  assert.match(consultationsBlock, /getAfter\(\/databases\/\$\(database\)\/documents\/pharmacistProfiles/);
  assert.match(consultations, /customerName: 'Client'/);
  assert.match(consultations, /queueVersion: 2/);
  assert.match(consultations, /batch\.set\(doc\(db, 'consultationPrivateData'/);
});

test('pharmacists can claim requests only through an atomic self claim', () => {
  assert.match(firestore, /resource\.data\.status == 'waiting'[\s\S]*?request\.resource\.data\.pharmacistId == request\.auth\.uid[\s\S]*?getAfter\([\s\S]*?availability == 'busy'/);
  assert.doesNotMatch(firestore, /isAuthenticated\(\) && resource\.data\.status == 'approved'[\s\S]*?request\.resource\.data\.availability == 'busy'/);
  assert.match(consultations, /runTransaction\(db/);
  assert.match(consultations, /where\('status', '==', 'waiting'\)[\s\S]*?orderBy\('createdAt', 'asc'\)[\s\S]*?limit\(50\)/);
});

test('WebRTC signaling is scoped to the active call participants and bounded payloads', () => {
  const signaling = block(firestore, 'match /callSignaling/{signalingId}', 'match /skincareRoutines');
  assert.match(signaling, /data\.status == 'inCall'/);
  assert.match(signaling, /sdp\.size\(\) <= 100000/);
  assert.match(signaling, /callerCandidates\.size\(\) <= 256/);
  assert.match(signaling, /calleeCandidates\.size\(\) <= 256/);
});

test('public contact writes are disabled and file uploads are owner scoped', () => {
  const contact = block(firestore, 'match /contactMessages/{messageId}', 'match /notifications');
  assert.doesNotMatch(contact, /allow create: if true/);
  assert.match(storage, /documentName in \['nationalId', 'syndicateCard', 'practiceLicense'\]/);
  assert.match(storage, /request\.resource\.size <= 10 \* 1024 \* 1024/);
  assert.match(storage, /request\.resource\.contentType\.matches/);
});

test('Realtime Database presence cannot be enumerated by other signed-in users', () => {
  assert.match(rtdb, /\.read": "auth != null && auth\.uid === \$uid"/);
  assert.match(rtdb, /\.write": "auth != null && auth\.uid === \$uid"/);
});

test('deployment configuration includes browser security headers', () => {
  assert.match(vercel, /Content-Security-Policy/);
  assert.match(vercel, /X-Content-Type-Options/);
  assert.match(vercel, /X-Frame-Options/);
  assert.match(vercel, /Strict-Transport-Security/);
  assert.match(vercel, /Permissions-Policy/);
});
