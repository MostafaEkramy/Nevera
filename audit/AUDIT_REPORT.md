# NEVERA Website Audit

**Audit date:** 2026-12-11  
**Repository snapshot:** `main`, starting commit `68a3dc6`  
**Final verdict:** **NOT PRODUCTION READY**  
**Scope:** source/config review, local changes, production build, lint, static checks, browser codec tests, and synthetic local Firebase emulator checks. No production or staging service was accessed or changed.

## Executive summary

NEVERA is a React 19 and TypeScript single-page application. The browser talks directly to Firebase Authentication, Cloud Firestore, Cloud Storage, and optional Realtime Database. Vercel serves the static build. There is no trusted application server or Cloud Functions code in this checkout. Audio sessions use WebRTC with public STUN servers and Firestore signaling.

I fixed several directly verified access-control issues in the repository: admin access no longer comes from a client-writable role, user documents are owner/admin only, patient intake and skin details are held in a private document, pharmacists claim their own queue requests, and signaling writes are participant-scoped. Vercel security headers, RTDB presence privacy, bounded queue reads, dashboard aggregate counts, lazy page/call loading, and a render error boundary were also added.

The app still trusts the browser for order prices and stock reservation, has no App Check enforcement or server-side rate limiting, has no TURN relay, and has multiple unbounded product/admin/history queries. The Firestore emulator loaded the full ruleset and exercised pharmacist verification. Other business flows and production headers still need runtime verification. No capacity or browser performance test ran.

## Architecture and critical journeys

| Area | Observed implementation |
|---|---|
| Frontend | React 19, TypeScript 7, React Router 7, Vite 8, Tailwind CSS 4, i18next (English/Arabic). |
| Identity | Firebase Authentication. User role/profile documents are in Firestore. |
| Data | Firestore client SDK; public catalog, customer orders, pharmacist portal, admin tools, consultation intake/reports, doctor referrals. |
| Uploads | New pharmacist verification files use private Firestore documents. Previously uploaded files depend on the original Cloud Storage bucket. |
| Presence | Optional Firebase Realtime Database, used for pharmacist presence. |
| Audio | WebRTC peer-to-peer audio, public STUN, Firestore offer/answer/ICE signaling. No TURN configuration found. |
| Hosting | Vercel SPA rewrite; response header configuration is now present locally but not observed on a deployed response. |
| Sensitive journeys | Registration and pharmacist document upload; customer checkout; consultation intake and call; pharmacist clinical report; referral booking; admin account and fulfillment operations. |

Firebase client configuration values such as an API key are public project identifiers; no Firebase service-account credential is shipped by the checked-in client source. `.env` remains ignored. A targeted working-tree scan found no common private-key/token patterns; a full dedicated repository-history scan was not available.

## Baseline and final checks

| Check | Before changes | After local changes |
|---|---|---|
| Production build | PASS; 2,887 modules, about 0.8 s. | PASS; 2,888 modules, about 0.8 s. |
| Lint | Exit 0; 71 warnings, 0 errors. | Exit 0; 72 warnings, 0 errors. Remaining warnings include unused imports and React effect/dependency/purity notices. |
| Main JS output | `index` 308.05 kB raw / 81.99 kB gzip; Firebase 739.26 / 221.57; Three 948.13 / 252.39. | `index` 276.11 / 74.17; React vendor 218.23 / 68.15; Firebase 743.43 / 222.70; 3D avatar chunk 943.70 / 250.07. The built HTML no longer preloads the 3D chunk on the public entry route. |
| Static security tests | No test script or security tests. | 8 Node regression assertions pass. They inspect source policy; they do not execute Firebase Rules. |
| k6 workload | No load test. | Script created and syntax-checked; **NOT RUN** because k6 is not installed and no authorized staging target was supplied. |
| Firebase Rules | Baseline rules were not exercised in an emulator. | Static policy checks and local Firestore registration/document access tests pass. Live configuration, other business flows, RTDB and Storage rules require separate verification. |
| Dependencies | Online `npm audit` failed DNS resolution (`ENOTFOUND registry.npmjs.org`); offline cache reported zero, which is not current advisory evidence. `npm ls --depth=0` reported an extraneous/invalid installed tree. | No dependency added. Current advisory database and clean-install result remain **NOT TESTED**. |
| Browser metrics | No Lighthouse/browser run. | LCP, INP, CLS, TTFB, and cross-browser behavior **NOT TESTED**. |

The final production build still emits a 943.70 kB raw 3D chunk, and Vite reports a chunk over its 500 kB warning threshold. That chunk is deferred from the public entry route; it is still downloaded by the pharmacist/3D experience. The bundle comparison is based on build artifacts, not a browser waterfall or field Core Web Vitals measurement.

## Verified and unresolved findings

| ID | Severity | Finding | Local status | Runtime verification |
|---|---|---|---|---|
| SEC-001 | Critical | Unverified email / client role could grant admin access. | Fixed in Auth UI, Firestore rules, and Storage rules. | Rules emulator and actual admin token **NOT TESTED**. |
| SEC-002 | High | Any signed-in user could read pharmacist `/users` documents containing contact data. | Fixed: owner/admin reads only. | Emulator **NOT TESTED**. |
| SEC-003 | High | Shared waiting consultations could expose name and skin data, including legacy documents. | Fixed for new records; `queueVersion: 2` keeps legacy waiting docs out of pharmacist queue reads; private intake stays separate. | Existing project records not inspected; emulator **NOT TESTED**. |
| SEC-004 | High | Any signed-in user could mark any pharmacist busy. | Fixed: only pharmacist/admin availability updates; pharmacist self-claim is transactional. | Race behavior **NOT TESTED** under emulator/load. |
| SEC-005 | High | Browser-authored orders and product stock updates are not authoritative. | Open: client can forge items/prices and decrement stock through direct writes allowed by current checkout rules. | Direct exploit reproduction against Firebase **NOT TESTED**. |
| SEC-006 | High | Consultation updates were too permissive. | Replaced with explicit claim/accept/reject/end/report/referral paths and field limits. | Rules compiler/emulator **NOT TESTED**. |
| SEC-007 | Medium | Public contact-message writes had no throttle. | Fixed: direct writes are denied; current contact UI sends to WhatsApp. | No deployed workflow check. |
| SEC-008 | Medium | Authenticated users could read other users' RTDB presence. | Fixed: presence read/write is owner-scoped. | Emulator **NOT TESTED**. |
| SEC-009 | Medium | No App Check enforcement or server-side rate limits were found. | Open; setup requires Firebase Console/project configuration or a trusted backend. | Enforcement **NOT TESTED**. |
| SEC-010 | Medium | Upload content type is client-supplied; there is no signature/malware validation. | Size, path, and declared MIME type are restricted; signature scanning remains open. | Upload/runtime validation **NOT TESTED**. |
| SEC-011 | High | WebRTC uses STUN only and has no reconnect/TURN relay. | Open infrastructure limitation. | Real network/call testing **NOT TESTED**. |
| SEC-012 | Medium | Firestore account disablement does not revoke the Firebase Auth account. | Protected routes and Firestore/Storage checks were tightened; trusted Auth disable/revoke is still absent. | Auth revocation **NOT TESTED**. |
| PERF-001 | Medium | Large Firebase/3D bundles were in the initial route graph. | Partially fixed: consultation and call UI are lazy; the public HTML no longer preloads the 3D chunk. | Device/network timing **NOT TESTED**. |
| PERF-002 | Medium | Full product/admin/order/history reads scale with collection size. | Partially fixed: dashboard counts use aggregation, queue is bounded/indexed, but catalog and history/admin list reads remain unbounded. | Firestore usage/latency **NOT TESTED**. |
| CONFIG-001 | Medium | No response security headers were configured. | Headers, CSP, and robots directives added in local config. | Actual Vercel response headers/CSP compatibility **NOT TESTED**. |
| PRIV-001 | Medium | Clinical, identity, and order data have no documented retention/deletion lifecycle. | Open; no data migration or deletion performed. | Production data/retention settings not accessible. |

Detailed evidence and remediation states are in [SECURITY_REPORT.md](SECURITY_REPORT.md), [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md), and [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md).

## Internal static checklist scorecard

These figures count code-level audit controls, not exploit probability, service uptime, or production certification. Live/unavailable checks are marked `NOT TESTED` and are not included in those fractions.

| Category | Score/status | Basis |
|---|---:|---|
| Security controls in source | 75/100 | 6 of 8 reviewed controls are present; order integrity and abuse controls remain open. Rules execution is separately **NOT TESTED**. |
| Performance controls in source | 80/100 | 4 of 5 reviewed items improved; full catalog reads remain. CWV are **NOT TESTED**. |
| Scalability | NOT TESTED | No authorized k6/Firebase load test or hosting project metrics. |
| Reliability controls in source | 40/100 | Error boundary and missed-ring recovery added; TURN/reconnection and operational monitoring remain open. |
| Database efficiency | 50/100 | Queue reads are bounded/indexed and dashboard uses aggregates; catalog and management/history reads remain unbounded. |
| Code quality | NOT TESTED | Build/typecheck pass; lint has 72 warnings and no agreed scoring rubric. |
| Accessibility | NOT TESTED | No automated WCAG/axe audit or keyboard/screen-reader session. |
| Testing | Static checks, Chrome/Edge codec tests, and pharmacist registration Auth/Firestore emulator paths pass | Other whole-site browser journeys and production-like load are **NOT TESTED**. |
| Deployment readiness | NOT TESTED | No deployment, live header check, or environment configuration verification. |
| Overall readiness | NOT TESTED | No production workload, security rules runtime test, or staging call/checkout validation. Verdict remains **NOT PRODUCTION READY**. |

## Remaining high-impact risks

1. Checkout must move order pricing, order creation, and stock reservation to trusted server code before real fulfillment. Client validation and Firestore rules cannot establish the authoritative product-price sum in the current design.
2. No App Check, server-side rate limiting, abuse monitoring, or operational alerts were verified. Enabling App Check requires Firebase Console setup and enforcement review.
3. A TURN service is needed for reliable calls across restrictive networks. No paid service or infrastructure was added.
4. The new rules require the matching frontend and Firestore indexes. Existing waiting documents without `queueVersion: 2` will be hidden from pharmacists and need safe manual reconciliation.
5. Historical Storage rules use Firestore profile reads to respect disabled accounts. Configure Firebase Storage-to-Firestore Rules integration before applying them.
6. The application still reads the full active catalog and has unbounded admin/history queries. Cost and latency rise with data size.
7. Static policies, Vercel headers, quotas, privacy retention, and the email-verified admin identity must be verified in the actual Firebase/Vercel projects before release.

## Sources

- [OWASP ASVS](https://asvs.owasp.org/)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [Firebase: Control access to specific Firestore fields](https://firebase.google.com/docs/firestore/security/rules-fields)
- [Firebase Security Rules basics](https://firebase.google.com/docs/rules/basics)
- [Firebase App Check enforcement](https://firebase.google.com/docs/app-check/enable-enforcement)
- [Firebase Realtime Database limits](https://firebase.google.com/docs/database/usage/limits)
- [Firebase pricing and quotas](https://firebase.google.com/pricing/)
- [Cloud Storage Rules and Firestore integration](https://firebase.google.com/docs/storage/security/rules-conditions)
- [Vercel project configuration and headers](https://vercel.com/docs/project-configuration/vercel-json)
