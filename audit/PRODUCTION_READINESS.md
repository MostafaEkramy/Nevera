# NEVERA Production Readiness

## Verdict

# NOT PRODUCTION READY

The local build passes. Checkout and inventory authority still reside in the browser, App Check and rate limiting are absent, production headers and usage are unverified, WebRTC has no TURN relay, and production capacity has not been measured. The pharmacist verification checks below cover that specific workflow.

## What is verified

- `npm run build`: **PASS**.
- `npm run test:security`: **8/8 static policy assertions PASS**.
- The actual Firestore rules ran in the local emulator against synthetic pharmacist applications. Staged uploads, atomic finalization, owner and administrator access, and denied cross-account reads were exercised. Chrome and Edge passed the document codec tests.
- Vercel, Firebase, RTDB, and index JSON files parse locally.
- `node --check audit/load/k6.js`: **PASS**.
- `npm run lint`: exit 0; 72 warnings, 0 errors.
- The HTML build no longer preloads the 3D avatar chunk on the public entry.

## Release blockers

### 1. Trusted checkout and inventory

Orders can be submitted with client-controlled item/pricing fields, and Firestore rules permit a signed-in client to decrement product stock. Move pricing, idempotency, and reservation to trusted server code and add concurrent checkout tests before accepting real paid orders.

### 2. Firebase Rules runtime validation and coordinated release

Only the pharmacist document flow has targeted Firestore emulator coverage. The rules were not published. The new consultation flow requires the matching frontend (`queueVersion: 2` and pharmacist self-claim) and the indexes in `firestore.indexes.json`. Existing waiting records without that marker will not appear to pharmacists and require safe reconciliation.

The admin identity must carry the Auth admin claim or sign in with the verified primary email configured in the rules. New pharmacist verification documents use Firestore directly on Spark. Access to historical Cloud Storage objects depends on the original bucket and its separate rules.

### 3. Abuse controls and operations

App Check is not initialized/enforced, no server-side rate limiting or monitoring is configured, and Auth/Firebase Console authorized domains and quota settings were not visible. Set up and verify these in the actual project before production.

### 4. Audio-call reliability

WebRTC uses public STUN only. No TURN relay, ICE restart, or reconnect flow was found. Test actual networks and configure relay infrastructure before relying on calls for care delivery.

### 5. Capacity and browser experience

No k6 run, browser performance audit, or 1,000-user scenario was executed. Firebase and Vercel plan/usage were not inspected. Do not claim 1,000 concurrent capacity from the build or static tests.

## Publish checklist

1. Preserve the current Firestore, Storage, and RTDB rules before replacement.
2. Confirm and verify the primary admin identity or custom claim.
3. Deploy the matching app build and `firestore.indexes.json` in a staging project.
4. Validate Firestore/Storage/RTDB rules in the Emulator Suite, including cross-user reads, disabled users, forged roles, queue claims, report writes, referrals, and signaling.
5. If historical Cloud Storage objects are still in use, verify their bucket access and Storage-to-Firestore rules integration.
6. Reconcile legacy waiting consultation records that lack `queueVersion: 2`.
7. Smoke-test registration and all three document uploads, orders, cancellation, pharmacist claim/reject, WebRTC, reports, doctor referrals, admin access, and account disablement.
8. Verify deployed CSP/headers, Firebase App Check enforcement, Firebase authorized domains, and quotas.
9. Run load/stress/soak tests against dedicated staging resources, including separate Firestore queue and audio-call workloads.
10. Implement trusted checkout, abuse controls, and an explicit clinical-data retention policy before launch.

No deployment, production data change, Firebase rules publication, billing enablement, or external load test was performed during this audit.
