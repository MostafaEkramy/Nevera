# NEVERA Security Report

**Method:** source/configuration review against OWASP authorization guidance and Firebase Rules behavior; static tests and local emulator tests. No production target was tested.
**Status:** source changes and targeted emulator tests are local. Firebase Rules have not been published.

## Findings

### SEC-001 — Admin bootstrap accepted an unverified identity

- **Severity:** Critical if the prior rules/client were deployed as checked in.
- **Evidence:** Original Firestore/Storage rules trusted the email `nevera@gmail.com` without requiring verification, and registration could assign `role: admin` from the client. The new policy is in [firestore.rules](../firestore.rules) and [storage.rules](../storage.rules); the client no longer assigns admin on registration in `src/services/auth.ts` and `src/contexts/AuthContext.tsx`.
- **Impact:** A user could have gained administrator permissions by claiming an unverified address or writing a role field.
- **Change:** Admin now requires the Auth custom claim `admin: true` or the verified designated email. Firestore profile role alone is not trusted. Client-created roles are restricted to customer/pharmacist.
- **Status:** Fixed in source. The pharmacist document flow is emulator verified, while admin authorization across other workflows and production deployment remain unverified. Existing admins relying only on `users/{uid}.role == 'admin'` will lose access. Verify `nevera@gmail.com` or assign a custom claim using a trusted Admin SDK process before publishing.

### SEC-002 — User profile documents exposed pharmacist contact details

- **Severity:** High.
- **Evidence:** The old `/users/{uid}` read rule permitted any authenticated user to read pharmacist user documents, which contain email/phone. New reads are owner/admin only; writes are allowlisted and self-updates cannot change email, UID, role, or disabled status.
- **Impact:** Authenticated users could enumerate pharmacist PII, subject to Firestore query rules.
- **Status:** Fixed in source; owner/admin and cross-account access were tested for pharmacist verification documents. Other workflow reads need separate emulator coverage.

### SEC-003 — Waiting queue exposed personal and health details

- **Severity:** High.
- **Evidence:** Old consultation documents could include customer names and skin summaries while every approved pharmacist could read waiting records. New requests use `customerName: 'Client'`, add `queueVersion: 2`, and write intake/skin summary to `consultationPrivateData`. The queue rule exposes only version 2 requests. Existing documents without this marker are therefore not readable by pharmacists as queue records.
- **Impact:** Clinical and identifying information could be disclosed to pharmacists not assigned to a patient.
- **Status:** Fixed for new records in source. Existing project records were not inspected. Legacy waiting requests will need cancellation/recreation or safe admin reconciliation after the paired frontend/rules rollout.

### SEC-004 — Any authenticated user could change another pharmacist's availability

- **Severity:** High.
- **Evidence:** The old rules let any signed-in user turn an approved pharmacist from available to busy. New availability updates require the pharmacist's own identity or admin. Consultation claim writes must target the caller's UID and pair with the pharmacist profile becoming busy through a transaction.
- **Impact:** Users could deny calls or race the queue by locking another pharmacist.
- **Status:** Fixed in source. Multi-client race behavior **NOT TESTED**.

### SEC-005 — Checkout trusts client-authored prices and inventory changes

- **Severity:** High; **open**.
- **Evidence:** `/orders` still accepts client-created item arrays and totals that are not checked against trusted product prices. `/products` still permits an authenticated client to decrease stock directly. The normal UI computes values in a transaction, but attackers can call Firestore directly.
- **Impact:** Forged orders, artificial stock depletion, inconsistent inventory, and fulfillment losses.
- **Recommendation:** Move order creation, price calculation, idempotency, and stock reservation to a trusted Cloud Function or other authenticated server. Keep admin-only product edits. This repository has no backend. Do not mark checkout production-safe until the trusted path and concurrency tests exist.
- **Status:** Open. No production data changed.

### SEC-006 — Consultation lifecycle and clinical report writes were broad

- **Severity:** High.
- **Evidence:** Old assigned-pharmacist writes allowed broad field updates without strict lifecycle transitions. New rules enumerate claim, accept, reject, end, report, and referral transitions; constrain report fields and lengths; and bind doctor appointments to an assigned pharmacist and active doctor.
- **Impact:** A compromised client could otherwise reassign consultations, change lifecycle state, or tamper with clinical notes.
- **Status:** Narrowed in source. Rules parser, emulator tests, and real referral/call round trip are **NOT TESTED**.

### SEC-007 — Public contact-message endpoint could be abused

- **Severity:** Medium.
- **Evidence:** The previous rules allowed unauthenticated writes to `contactMessages`; current UI routes contact requests to WhatsApp. The new rules deny client writes to that collection.
- **Impact:** Document spam and avoidable Firestore quota use.
- **Status:** Fixed in source; verify there is no separate production contact workflow before publishing.

### SEC-008 — Realtime presence could be read by any signed-in user

- **Severity:** Medium.
- **Evidence:** `database.rules.json` now restricts presence reads and writes to the matching Auth UID.
- **Impact:** Other users could enumerate online pharmacist session keys.
- **Status:** Fixed in source; RTDB emulator test **NOT TESTED**.

### SEC-009 — No App Check or server-side rate limiting

- **Severity:** Medium; **open**.
- **Evidence:** No App Check initialization/enforcement or trusted rate limiter was found. Direct Firebase clients can bypass the React UI. Firebase Rules prevent unauthorized reads/writes but do not provide general request throttling.
- **Impact:** Automated abuse can consume reads/writes or Auth quotas and degrade service.
- **Recommendation:** Configure App Check in Firebase Console and measure enforcement before enabling it; add per-user/IP abuse controls in a trusted backend for expensive operations. No App Check key or server was provisioned.
- **Status:** Open; enforcement **NOT TESTED**.

### SEC-010 — Upload metadata is client supplied

- **Severity:** Medium; residual risk.
- **Evidence:** Storage rules restrict owner path, three document names, 10 MB size, and a PDF/JPEG/PNG/WebP content-type string. The browser registration flow repeats size/type checks. Client-provided content type is not file-signature validation, and no malware scanning service exists.
- **Impact:** A malicious file can be mislabeled. Reads are limited to the owner/admin, reducing public distribution risk, but admin review still handles uploaded content.
- **Recommendation:** Validate signatures and scan files in a trusted upload processor before rendering or downloading them in the admin panel.
- **Status:** Static constraints added; actual upload and Storage rules integration **NOT TESTED**. `storage.rules` uses Firestore profile lookups, so Firebase Storage-to-Firestore Rules integration must be configured.

### SEC-011 — WebRTC signaling lacked participant/field constraints

- **Severity:** High for session privacy; mitigated in source.
- **Evidence:** Signaling rules now require an active `inCall` consultation and the caller/assigned pharmacist, allow only role-appropriate fields, and cap SDP/candidate list sizes.
- **Impact:** Unrelated authenticated users could otherwise inspect or manipulate offer/answer/candidate documents.
- **Residual:** Signaling documents are not automatically deleted and no retention job was found. Only active participants can read them under the new rules; retained documents still consume storage.
- **Status:** Fixed in source; WebRTC rules and connectivity **NOT TESTED**.

### SEC-012 — Account disablement does not disable Firebase Auth itself

- **Severity:** Medium; residual.
- **Evidence:** The app uses `users/{uid}.disabled` and now fails closed for most Firestore/Storage profile checks and protected routes. No trusted Admin SDK exists to disable/revoke the Firebase Auth user.
- **Impact:** A disabled person may keep an Auth session and reach public pages; Firebase service rules must deny protected data independently. RTDB presence rules are UID-scoped but do not consult the Firestore disabled field.
- **Recommendation:** Disable/revoke the Firebase Auth account through a trusted administrative process as well as setting the app profile flag.
- **Status:** UI and Firestore/Storage checks updated; account revocation is not implemented.

## Other security checks

- **XSS / unsafe HTML:** A targeted source search found no `dangerouslySetInnerHTML`, `innerHTML =`, `eval()`, or `new Function()` matches. React JSX escapes text by default; this was not a browser penetration test.
- **SQL injection / RCE / SSRF:** No application backend or SQL/API service exists in this repository, so those server-side attack paths were not applicable to inspected code. Firebase SDK calls still require Rules enforcement.
- **CSRF / CORS:** No custom cookie-authenticated server API was found. Firebase SDK token handling is used in the browser. Firebase Auth authorized domains and project API restrictions are Console settings and **NOT TESTED**.
- **Open redirects:** No verified exploitable redirect was found in the reviewed route flow; no automated dynamic test.
- **Brute force / credential stuffing:** Auth is delegated to Firebase; project-level abuse protection and quotas were not accessible.
- **Secrets:** `.env` is ignored and no common secret patterns were found in the targeted working-tree scan. A dedicated full-history secret scanner was unavailable. Firebase client config/API identifiers are public config, not service-account credentials.
- **Security headers:** CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` are configured in `vercel.json`. A deployed HTTP response and CSP login/audio compatibility are **NOT TESTED**.

## Verification

- `npm run test:security`: **8 passed**, static source checks only.
- `npm run build`: **PASS**.
- Local Firestore Emulator Suite loaded the full rules and exercised registration, private document access and invalid manifests. Consultation, RTDB and historical Storage rules runtime coverage is **NOT TESTED**.
- Dependency advisory database: **NOT TESTED** (registry DNS lookup failed).
- Penetration test / live Firebase project: **NOT TESTED**.

## Source anchors

Line references below point to the current local tree; absence findings point to the relevant client/config file reviewed.

| ID | Affected files and lines |
|---|---|
| SEC-001 | `firestore.rules:7-45,58-89`; `storage.rules:10-18`; `src/services/auth.ts:22-60`; `src/contexts/AuthContext.tsx:54-108,126-150`. |
| SEC-002 | `firestore.rules:58-89`. |
| SEC-003 | `src/services/consultations.ts:41-85`; `firestore.rules:214-235,330-366`; `src/components/consultation/ConsultationQueue.tsx:33-54`. |
| SEC-004 | `firestore.rules:107-134,249-261`; `src/services/consultations.ts:88-180`; `src/components/consultation/PharmacistIncomingCallListener.tsx:57-94`. |
| SEC-005 | `firestore.rules:158-211`; `src/services/orders.ts:40-140`. |
| SEC-006 | `firestore.rules:214-329`; `src/services/consultations.ts:162-310`. |
| SEC-007 | `firestore.rules:434-438`; current WhatsApp form is `src/components/contact/ContactForm.tsx:1-60`. |
| SEC-008 | `database.rules.json:1-14`. |
| SEC-009 | No App Check or rate limiter initialization was found in `src/services/firebase.ts:1-35` or a backend directory; no backend directory is present. |
| SEC-010 | `storage.rules:4-30`; upload checks in `src/services/auth.ts:67-82`. |
| SEC-011 | `firestore.rules:368-432`; `src/services/webrtc.ts:58-130,150-235`; STUN config in `src/utils/constants.ts:50-56`. |
| SEC-012 | Disable flag update in `src/services/admin.ts:82-110`; client gates in `src/components/auth/ProtectedRoute.tsx:20-39`; Firestore account checks in `firestore.rules:15-45`. |

## References

- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP ASVS](https://asvs.owasp.org/)
- [Firebase field-level rules guidance](https://firebase.google.com/docs/firestore/security/rules-fields)
- [Firebase Rules basics](https://firebase.google.com/docs/rules/basics)
- [Firebase App Check enforcement](https://firebase.google.com/docs/app-check/enable-enforcement)
- [Storage Rules and Firestore data](https://firebase.google.com/docs/storage/security/rules-conditions)
