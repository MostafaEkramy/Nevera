# Audit Changelog

**2026-12-11 — Local audit changes**

## Security and Firebase

- Removed client-side assignment of the administrator role and stopped trusting Firestore `role: admin` as an authorization source.
- Restricted user document reads to the owner and verified admin; limited client-created user fields and owner profile edits.
- Added account-disabled checks to Firestore/Storage authorization paths and protected routes.
- Added a `queueVersion: 2` marker; new consultation records keep customer identity/health data out of the shared queue and store intake in `consultationPrivateData`.
- Replaced broad consultation mutation permissions with explicit claim, accept, reject, end, clinical report, and doctor-referral paths.
- Restricted call signaling to active participants, role-specific fields, SDP size, and ICE candidate counts.
- Denied public `contactMessages` writes and restricted RTDB presence reads to the matching user.
- Added upload size/type/path guards and allowlisted profile fields.
- Added Firestore indexes and deployment instructions. Firebase rules were not deployed.

## Performance and reliability

- Deferred the customer consultation page and audio call interface.
- Removed explicit Three.js vendor grouping so the public entry no longer preloads the 3D chunk.
- Removed repeated customer-side queue allocation polling; pharmacists now claim requests through a transaction and bounded indexed queue pages.
- Added stale-ring recovery and bounded active-call lookups.
- Replaced dashboard full-collection totals with count aggregation queries and a five-order recent list.
- Limited audio analyzer UI updates to meaningful signal changes at approximately 20 FPS.
- Added a React render error boundary and a static client initialization script compatible with a self-only script CSP.
- Added Vercel response headers and `robots.txt` disallow rules for private app routes.

## Verification and artifacts

- Added `npm run test:security` with eight Node static policy regression checks.
- Added local/staging-guarded k6 smoke/load/stress/spike/soak/recovery scenarios. k6 was not installed; no test was run.
- Created all requested audit reports and [Firebase rules install notes](FIREBASE_RULES_INSTALL.md).
- The baseline audit build passed and lint exited 0 with 72 warnings. The dependency registry audit, browser performance metrics and production load tests remain unverified.

## Pharmacist registration on Spark

- New registration writes three private verification files to Firestore. The form compresses images and PDFs when it saves space, and the administrator retrieves a file's parts on download. The production build passes.
- Added real browser codec coverage in Chrome and Edge, including image resizing and PDF reconstruction. The local Firestore emulator exercised private reads, staged writes and atomic registration with synthetic data. [Reproduction and setup](FIREBASE_RULES_INSTALL.md)
- Editing an existing pharmacist's user details preserves education and review status. Administrator role changes and new pharmacist profile creation commit together.
