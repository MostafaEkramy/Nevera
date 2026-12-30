# NEVERA • Local release review

**Local audit baseline** — The initial local review was performed against `346178e` without publishing or touching live records. The owner subsequently authorized the release to GitHub, Vercel and Firebase. The local tests below use synthetic data. Production release checks are separate.

**Release preparation** — The Vercel production project now uses a dedicated checkout service account with federated identity. No private key file is required. A production build checks the token exchange, an Auth lookup and a Firestore transaction using random absent IDs, without creating an order. Preview environments have no checkout authority. Node 24 was used for the final build and the local order dashboard test now checks timestamp conversion. The Firebase Storage API and bucket are absent in this project. Leave file collection disabled. Do not assume the repository's Storage rules are published.

## Deleting an order

In **Admin → Orders**, the trash button sits to the right of Manage for every status, including pending and cancelled. The bilingual dialog identifies the order, customer, total and status, explains permanence, defaults to Cancel, supports Escape and restores focus. Submission locks while pending. A transaction rechecks the owner, timestamps, amount and state before deleting the selected order and writing its administrative event. An intervening change requires a fresh review. An already absent order and a write failure give distinct messages.

This permanently removes the order from Firestore and subsequent customer and admin reads. An already open customer page may show its old copy until refreshed. A minimal event with IDs, action and time survives for traceability and to prevent a delayed checkout retry from recreating the order. Preserve that marker while replay protection depends on it. Deletion does **not** issue a refund, recall a shipment, contact a payment processor or erase backups.

### Stock on cancellation and deletion

Cancelling or directly deleting a pending, confirmed, processing or shipped order releases its reserved quantities in the same Firestore transaction as the order change and audit event. For shipped goods, confirm the items have physically returned before proceeding. Deleting a delivered or already cancelled order leaves inventory unchanged. Older cancellations are not backfilled because staff may have adjusted stock manually. Missing products stay deleted and the admin receives a warning. The operation reads the latest stock and writes once per distinct remaining product. No extra background listener or server function is required.

## Findings before changes

The evidence describes the starting source policy. No production security incident or production configuration was inferred from it.

| ID and severity | Confirmed evidence | Impact and local response |
|---|---|---|
| S1 · High | `firestore.rules` lines 261–272 and 286–315, `src/services/orders.ts` | Checkout was controlled by the browser. Rules checked matching positive totals without binding them to catalog records and allowed independent stock decrements. Move pricing and reservation into one server transaction, deny direct order creation and restrict inventory editing. |
| S2 · Medium | `firestore.rules` lines 261–283 | Public reads also covered inactive products, brands and categories. Align public queries with active-only rules. Check old image caches separately. |
| S3 · Medium | `firestore.rules` lines 485–511 | Administrators had broad signaling access and the assigned identity check did not recheck pharmacist approval. Only active participants can now exchange signaling. Admin deletion remains available. |
| S4 · High privacy impact | `storage.rules` lines 4–27, original signup form and `src/services/auth.ts` | Sensitive document intake lacked an agreed retention schedule. The legacy Storage create rule accepted owners without a profile or special upload grant. Public signup no longer collects documents. Restrict legacy paths and test owner isolation. |
| S5 · Medium | `firestore.rules` lines 286–315 and admin mutation services | Broad order updates and deletion lacked an enforced corresponding audit record. Restrict state transitions and require a matching fresh event. Other selected admin mutations also log events in the app. |
| U1 · Medium | `OrdersManagement.tsx`, `FeaturedProducts.tsx`, `StorePage.tsx`, locales | No row deletion action. Missing store translation, controls over an intentionally empty catalog and repeated marketing content obscured the next useful action. Add deletion and distinct catalog states. |
| D1 · High advisory | Registry audit of the intermediate dependency tree after adding the server SDK | Five high-severity dependency paths were reported. Compatible lockfile updates without a forced major upgrade returned zero reported vulnerabilities in the subsequent npm audit. This is a point-in-time registry result. |

**Potential risks.** Provider-level password enforcement, enumeration protection, allowed domains, storage CORS, service account privileges, email delivery, privileged session expiry, file scanning, relay coverage, deployed headers, cloud quotas and cleanup jobs require operational checks. The local tests cannot establish their production status.

**Preventive improvements.** Constrain redirects and image sources, limit repeated submissions, guard profile changes, suppress raw technical errors, prepare optional App Check, and document deletion and recovery. No new HTML injection path was introduced. Review future rich text separately.

## Security and integration

- **Orders.** The application sends a same-origin JSON POST to `/api/checkout`. The handler checks method, content type, declared size, fetch site when available, token and revocation, optional App Check proof, active profile and input shape. The server-only Admin SDK transaction uses current active products, positive integer-cent prices, stock, distinct IDs, 1–50 lines, a per-user retry identifier and a request fingerprint. Changed prices or inadequate stock require cart review. Five committed orders per account per rolling minute are allowed. No payment webhook, shipping rule or separate promotional discount engine was invented. Total equals merchandise subtotal. Clients cannot mark orders paid, change totals or directly cancel. An admin can cancel through the audited workflow. Decide on customer cancellation requests before rollout.
- **Accounts.** Admin authority requires a trusted claim or the verified designated primary identity. A role label alone cannot grant it. The existing protected-admin and manual pharmacist approval controls remain. Doctors need a matching active assignment. Unresolved and disabled profiles cannot enter protected screens. New accounts use 15-character guidance with a strength indicator and password-manager autocomplete. Existing sign-ins are preserved. Verification mail is requested after successful registration. UI throttles allow 8 login, 3 registration and 3 reset attempts per tab per minute. These local controls need provider protections against other clients.
- **Files.** Contact-only pharmacist applications start pending and offline. No document upload or WhatsApp handoff is requested. Keep the legacy `verificationUpload` claim unissued. Legacy access uses private ownership, fixed object names, type, size and metadata constraints. A signed-off scanning and deletion pipeline is still required before reopening uploads. Browser compression and declared MIME types cannot verify file safety. Consultation file paths are closed. Catalog data URLs are limited to supported raster images. Remote images must use credential-free HTTPS and may disclose network addresses to the image host.
- **Consultations.** Immediate audio with avatar, generated session IDs, five server-timed starts per rolling minute per account, one atomic acceptance and a separate private intake. The shared waiting queue omits the patient's answers. Consent starts unchecked and sharing a skin summary is optional. Receipt version and server time are tied to creation. New standalone notes are blocked. An assigned, approved pharmacist can submit a structured assessment and treatment after the call when a versioned receipt exists. Historical reports remain readable to authorized parties. Sessions without a receipt are read-only for reports. The receipt records an authenticated assertion and cannot independently prove what the patient saw. App recording, transcription and patient image capture are off. Session closure stops signaling access but does not guarantee all abandoned signaling is erased. The previous TURN mechanism still requires a configured relay. No real media test was made.
- **Logging.** Application events omit delivery addresses, tokens, health text and file contents. Selected admin intake detail access emits an event. This covers only part of the read surface. Console access, privileged server actions and all list reads need independent review.
- **Headers.** Vercel configuration covers CSP, frame protection, nosniff, HSTS, same-origin referrers and permissions. The SPA allows same-origin microphone use for both participants and disables camera and display capture. Route-only isolation would need a separate document. Inline styles remain for dynamic positioning. The policy does not allow general inline scripts or eval. Test deployed deep links and integrations before enforcing additional restrictions.
- **Secrets.** Firebase web identifiers are public. A focused pattern scan of 56 reachable commits and selected current source, API and built assets found no matches for the checked private-key headers, common service token prefixes or filled server secret assignments. The scan is limited to those signatures. No secret values are recorded here.

## Design and accessibility

- Preserved the burgundy and cream palette, Nefertiti identity and both reading directions. Reduced the hero lockup, consolidated shopping and consultation steps, and removed redundant calls to action, sample testimonials and unsupported statistics. No fabricated products, prices, licenses, ratings or clinical claims were added to the site.
- The empty home and store presentation explains that products are coming soon and provides a useful next action. Empty catalogs hide filters and sorting. Loading, errors with retry, empty inventory and zero search matches are separate states. Price boundaries come from active records rather than a zero default or one partial page. Bounded browse requests remain separate from full text and custom sorts.
- Simplified responsive navigation, added clear links to auth and legal pages, improved labels and target sizes, isolated mixed-direction names, prices and phone numbers, restored focus indicators and reduced animation. Modal focus stays within the dialog and returns on dismissal. The product strip can be paused. The fullscreen loader waits 160 ms to avoid flashing on fast navigation.
- Registration includes password feedback, autocomplete and a private contact-based pharmacist review step. The immediate consultation flow explains audio, access, optional summary, consent, referral, clinical limits and when to seek care. Fee and duration are referred to the team pending owner decisions. The visitor privacy notice links to contact and identifies unspecified retention.
- Sample WCAG contrast calculations from source colors gave **12.33:1** for 90% cream on deep burgundy, **7.29:1** for light-theme muted text on white and **6.95:1** for dark-theme muted text on the dark surface. These are selected solid-color pairs, without a full accessibility certification.

## Local verification

| Check | Actual result |
|---|---|
| Build and language guard | Passed. 740 Arabic and English strings matched, literal translation calls checked, TypeScript project build and Vite production bundle completed. |
| Lint and whitespace | Oxlint exited 0 with 15 warnings. Remaining issues include effect state updates, dependencies, component-only exports and avatar immutability. Git diff whitespace check passed. |
| Node tests | 53 passed, 0 failed, 1 skipped in Node. The skipped browser-only codec case passed separately in a browser with real PNG, JPEG and WebP resizing and a byte-for-byte PDF round trip. |
| Firebase Emulator Suite | **24 passed, 0 failed, 0 skipped**. One clean-catalog test then 23 tests across local Auth, Firestore and Storage. Expected permission denials were asserted. |
| Browser layout matrix | **160/160 passed** with fixtures. 16 routes or states × Arabic/English × 320, 375, 768, 1024 and 1440 px. 2,276 control rectangles examined. All six guest route redirects reached login, and guest pages showed no admin link. |
| Admin interaction | Confirmed 44 px trash button to the right of Manage on desktop. Tested English pending and Arabic cancelled orders, Cancel, Escape, focus return, successful removal, stale confirmation, already absent and failed deletion using local fixtures. |
| Browser scope | Home, empty and failed store, consultation, contact, cart, login, registration, recovery, privacy, terms, 404, admin orders and guest access to admin, profile and order history. Checks covered direction, overflow, missing labels or alt attributes, nested controls and leaking keys. The browser pass preceded the last consent and account-specific read refinements. The preview rebuilt after them. |
| Bundle observations | Vite flagged the Firebase chunk at 694.14 kB (207.25 kB gzip) and the avatar selection chunk at 986.18 kB (262.46 kB gzip). These are build artifacts, not measured home-page transfer. |

### What the emulator proved

- Guest and unrelated customer reads of orders were denied. Customers could not create orders directly, edit role or privilege flags, set stock, price, total, discount, ownership, payment or shipment state, or delete the order. Duplicate retries resulted in one reservation. Two requests racing for the final units produced one success. Stale price, rate limit and disabled profile cases were rejected.
- Only an authorized admin could delete an order in each of the six supported states. Tests checked stock release by status, cancellation followed by deletion, simultaneous changes, the neighboring order, customer and admin lists, missing records, fresh confirmation after a state change and append-only events.
- Waiting queue delivery to two pharmacists, a single winner, rejection of unapproved and unassigned access, private intake, cross-account isolation, single rating, report races, doctor assignments and revocation were exercised. Tests denied admin and pharmacist standalone notes, receipt edits and new reports without a receipt. The patient and assigned pharmacist could exchange signaling only during the active session. A session deletion preserved its booking.
- Contact-only applications stayed pending with no files. Legacy staging, incomplete manifests, owner and admin reads, cross-user paths, oversized or invalid objects, metadata, listing, overwrites and closed consultation paths were checked. The suite also covered account deletion preserving Auth and rejection of protected administrator changes.

### Reproduce on a local machine

Use the pinned dependency tree, Node with TypeScript stripping (tested with Node 26), a compatible Firebase CLI, Java 21 and the emulator binaries. A clean dependency install is only needed on a fresh checkout. Run from the project root in PowerShell. Use a clean demo emulator database without imported production data.

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run build
$files = Get-ChildItem audit/tests -Filter '*.test.mjs' | Where-Object Name -NotMatch '\.emulator\.' | ForEach-Object FullName
node --test --test-reporter=spec $files
firebase emulators:exec --config firebase.emulators.json --only "auth,firestore,storage" --project demo-nevera-verification --non-interactive "node audit/run-emulators.mjs"
node audit/preview/review.mjs
node audit/preview/review.mjs --serve
```

Use the printed loopback address. Open `/matrix` for responsive checks and `/codec` for the browser codec. Try `/admin/orders?fixture=admin&lang=ar` and repeat with `&outcome=changed`, `&outcome=missing` and `&outcome=fail`. The preview uses mock auth and services, self-only network connections and local assets. Stop it with Ctrl+C. Never publish the fixture server. Registry audit can be repeated separately with `npm.cmd audit` when network access is authorized.

## Required before any deployment

1. **Owner TODO.** Approve retention and deletion triggers for each record, backups and audit markers. Approve handling of minors and outside patients, consent language, clinical report access, recording policy, consultation cost, duration and free conditions, and contact verification. Keep uploads and recording off. Define shipping, returns, tax, cancellation, restocking, refunds and payment responsibilities. Supply real evidence before publishing trust claims.
2. **GitHub TODO.** Review the diff and new files together, keep private environment values and local emulator outputs untracked, configure protected review and required build and test checks. Use an isolated preview environment. A push to a production-linked branch can trigger deployment. Obtain fresh approval first.
3. **Firebase TODO.** Use a separate test project and synthetic identities. Review authorized domains and email templates, configure password policy and enumeration protection where supported, verify primary administrator identity and custom claims, review IAM and bucket CORS. Stage rules and indexes, wait for index readiness and test actual catalog queries. Monitor App Check first. Check browser, REST, image proxy cache misses and privileged calls before any service enforcement. Keep billing unchanged.
4. **Vercel checks.** Use the correct project ID, `FIREBASE_CLIENT_EMAIL` and `GCP_WORKLOAD_IDENTITY_PROVIDER` in production. Never prefix a secret with `VITE_`. Missing checkout configuration returns 503. Do not ship emulator environment variables. Configure optional public App Check site key and server enforcement separately. Keep TURN disabled until a relay is available. Verify token revocation, CSP, auth email links, private downloads, microphone permissions, REST calls and redirects on the staging origin.
5. **Release coordination.** The frontend, API, indexes and rules must work as a set. Old clients creating orders directly or omitting the consent and rate-limit records will fail. Do not release the rules or frontend alone. Rehearse backup and restore, monitor errors, establish rollback to a compatible secure release and get explicit sign-off. The [privacy and operations guide](PRIVACY_AND_OPERATIONS.md) includes the data map, export and deletion checklist, monitoring, rollback and recovery procedures.

**Unverified or outstanding.** Live authentication, cloud rules and headers, actual third-party network failures, physical mobile devices, all browser engines, screen readers, live calls and TURN, sustained capacity, privileged session policies, backups and legal compliance remain unverified. Catalog full-text searches and some administrative lists still scale with the number of records. A complete audited clinical read service, automatic retention, document malware scanning and a trusted payment integration were not installed. No production-readiness or concurrent-user guarantee is made.

## Changed files and reasons

| File | Change | Purpose |
|---|---|---|
| `.gitignore` | Edited | Exclude local Vercel and Firebase deployment state. |
| `server/checkoutIdentity.mjs` | Added | Scope short-lived workload credentials to production and share them with Auth and Firestore. |
| `server/checkCheckout.mjs` | Added | Reject a configured production build if its checkout identity cannot reach Auth and Firestore. |
| `.env.example` | Edited | List blank public and server settings with clear deployment boundaries. |
| `api/checkout.mjs` | Added | Handle same-origin POST validation, authenticated identity, optional app proof and generic responses. |
| `audit/check-i18n.mjs` | Added | Compare language keys and check literal translation references. |
| `audit/LOCAL_RELEASE_REVIEW.md` | Added | Record implementation, local evidence, reproduction, remaining work and the file inventory. |
| `audit/preview/codec.mjs` | Added | Share real image and PDF round-trip browser checks. |
| `audit/preview/matrix.html` | Added | Provide the isolated browser results page. |
| `audit/preview/matrix.js` | Added | Exercise both directions, five widths and sixteen route states. |
| `audit/preview/review.mjs` | Added | Build and serve a loopback-only preview with synthetic services. |
| `audit/PRIVACY_AND_OPERATIONS.md` | Added | Map personal data, ownership, deletion, export, monitoring, rollback and recovery. |
| `audit/run-emulators.mjs` | Added | Require demo endpoints and run the clean catalog before other fixtures. |
| `audit/tests/account-ui.test.mjs` | Added | Test password feedback, local redirects, account fields, consent and throttles. |
| `audit/tests/account-verification.emulator.test.mjs` | Added | Verify contact-only applicants remain pending and have no document records. |
| `audit/tests/admin-deletion.emulator.test.mjs` | Edited | Exercise deletion by role and status, concurrency, stale confirmations, audit events and clinical cleanup. |
| `audit/tests/catalog.emulator.test.mjs` | Edited | Check active-only reads, caching, pagination and real price boundaries. |
| `audit/tests/checkout.emulator.test.mjs` | Added | Check trusted stock, totals, isolation, retries, disabled accounts and last-unit contention. |
| `audit/tests/checkout.test.mjs` | Added | Test payloads, endpoint rejection and permitted image sources. |
| `audit/tests/consultation-queue.emulator.test.mjs` | Edited | Test private consent, rate windows, assignment and legacy read-only reports. |
| `audit/tests/consultation-rating.emulator.test.mjs` | Edited | Create queue fixtures with consent and counter writes for the concurrent rating test. |
| `audit/tests/doctor-workflow.emulator.test.mjs` | Edited | Exercise the referral flow with an explicitly consented test session. |
| `audit/tests/firestore-verification.emulator.test.mjs` | Edited | Test restricted document staging and authorized legacy finalization. |
| `audit/tests/storage.emulator.test.mjs` | Added | Cover role isolation, object validation and closed consultation uploads. |
| `audit/tests/verification-codec.test.mjs` | Edited | Reuse one browser codec case between the runner and manual preview. |
| `audit/tests/verification-flow.emulator.test.mjs` | Edited | Use a trusted test upload grant for the legacy lifecycle and profile deletion. |
| `firebase.emulators.json` | Edited | Connect the local Storage rules runner alongside Auth and Firestore. |
| `firestore.indexes.json` | Edited | Support active catalog minimum and maximum price queries. |
| `firestore.rules` | Edited | Restrict private data, active catalog reads, order transitions and deletions, approval, consent, signaling and call limits. |
| `package-lock.json` | Edited | Pin server dependencies and compatible security fixes. |
| `package.json` | Edited | Run the locale guard before building and declare the server Admin SDK. |
| `server/checkout.mjs` | Added | Reprice products, validate purchases and atomically reserve stock with idempotency and rate limits. |
| `src/components/auth/attempts.ts` | Added | Apply independent in-memory throttles without recording credentials. |
| `src/components/auth/AuthShell.tsx` | Added | Share simple navigation, language switching and policy links on account pages. |
| `src/components/auth/password.ts` | Added | Share registration guidance, strength estimation and local-only return paths. |
| `src/components/auth/ProtectedRoute.tsx` | Edited | Wait for the right active profile and show applicant review status. |
| `src/components/cart/CartItem.tsx` | Edited | Use safe sized thumbnails, isolated values and accessible responsive actions. |
| `src/components/cart/CartSummary.tsx` | Edited | Improve semantics, live totals, RTL alignment and checkout controls. |
| `src/components/checkout/CheckoutForm.tsx` | Edited | Match field limits to the server validator. |
| `src/components/consultation/AudioCallInterface.tsx` | Edited | Use generic audio feedback and keep technical details out of production logs. |
| `src/components/consultation/ConsultationHistory.tsx` | Edited | Use consent-aware reports and preserve read-only history. |
| `src/components/consultation/PharmacistPresenceTracker.tsx` | Edited | Restrict technical diagnostics to development. |
| `src/components/contact/ContactInfo.tsx` | Edited | Use consistent headings, shared social links and readable mixed-direction contact values. |
| `src/components/home/ConsultationIntro.tsx` | Removed | Consolidate repeated consultation messaging into the shared flow. |
| `src/components/home/CTASection.tsx` | Removed | Remove the redundant end-of-page prompt. |
| `src/components/home/FeaturedProducts.tsx` | Edited | Show a useful localized empty state and distinct retry or populated content. |
| `src/components/home/HeroSection.tsx` | Edited | Reduce the logo footprint and support a real available product visual. |
| `src/components/home/HowItWorks.tsx` | Edited | Explain the actual shopping and immediate consultation steps. |
| `src/components/home/PopularBrands.tsx` | Edited | Show relevant brands using validated, sized logo images. |
| `src/components/home/ProductCarousel.tsx` | Edited | Allow pausing auto-motion and honor reduced motion settings. |
| `src/components/home/SkincareContent.tsx` | Removed | Remove repetitive generic advice from the landing page. |
| `src/components/home/TestimonialsSection.tsx` | Removed | Remove unsupported customer review content. |
| `src/components/home/WhyChooseUs.tsx` | Removed | Remove redundant benefit cards and unsupported claims. |
| `src/components/layout/Footer.tsx` | Edited | Increase contrast, simplify links and keep the health notice accessible. |
| `src/components/layout/Navbar.tsx` | Edited | Rework navigation for small screens, keyboard input, language and role visibility. |
| `src/components/layout/SocialLinks.tsx` | Added | Share accessible external contact actions with larger tap targets. |
| `src/components/order/OrderCard.tsx` | Edited | Validate archived product image URLs and handle missing thumbnails. |
| `src/components/store/CatalogState.tsx` | Added | Provide common coming-soon, loading and recovery UI. |
| `src/components/store/ProductCard.tsx` | Edited | Guard image URLs and improve product links, prices and controls. |
| `src/components/store/ProductFilters.tsx` | Edited | Use real price limits, accessible labels and responsive filter actions. |
| `src/components/store/ProductSort.tsx` | Edited | Label the sort control and improve its hit area and focus state. |
| `src/components/ui/AppErrorBoundary.tsx` | Edited | Limit production error detail. |
| `src/components/ui/Input.tsx` | Edited | Generate unique input IDs and associate validation errors. |
| `src/components/ui/LoadingSpinner.tsx` | Edited | Delay the fullscreen indicator and clear timers. |
| `src/components/ui/Modal.tsx` | Edited | Contain focus, support keyboard dismissal and restore focus. |
| `src/components/ui/NumericInput.tsx` | Edited | Support boundary hints and stepping from the displayed price limit. |
| `src/components/ui/StatusBadge.tsx` | Edited | Check translation availability before choosing the status namespace. |
| `src/contexts/AuthContext.tsx` | Edited | Keep profiles scoped to the signed-in identity and react to role and disabled changes. |
| `src/contexts/CartContext.tsx` | Edited | Avoid persistent cart diagnostic output in production. |
| `src/hooks/useFirestore.ts` | Edited | Provide generic UI errors and restrict detailed diagnostics. |
| `src/hooks/useWebRTC.ts` | Edited | Keep connection diagnostics out of production logs. |
| `src/i18n/accountCopy.ts` | Added | Share bilingual authentication, review, consent and privacy text. |
| `src/i18n/index.ts` | Edited | Provide a fallback that avoids displaying internal translation keys. |
| `src/i18n/locales/ar.ts` | Edited | Supply neutral Arabic purchase, catalog, navigation and administration copy. |
| `src/i18n/locales/en.ts` | Edited | Supply corresponding English copy and remove unsupported claims. |
| `src/i18n/storeExperience.ts` | Added | Provide bilingual storefront, navigation and shopping states. |
| `src/index.css` | Edited | Improve contrast, tap targets, focus visibility and reduced motion support. |
| `src/layouts/DashboardLayout.tsx` | Edited | Fit dashboard controls and identity text on narrow screens. |
| `src/layouts/MainLayout.tsx` | Edited | Provide a main focus target and consistent route scroll reset. |
| `src/pages/admin/AdminDashboard.tsx` | Edited | Show loading feedback and remove unused imports. |
| `src/pages/admin/ConsultationsManagement.tsx` | Edited | Record selected intake access without clinical content. |
| `src/pages/admin/DoctorsManagement.tsx` | Edited | Align new doctor credentials with password guidance and autocomplete. |
| `src/pages/admin/InventoryManagement.tsx` | Edited | Check expected stock, surface conflicts and display loading progress. |
| `src/pages/admin/OrdersManagement.tsx` | Edited | Add the right-side delete action, accessible confirmation and stale or failed write handling. |
| `src/pages/admin/PharmacistsManagement.tsx` | Edited | Distinguish contact-only review from legacy document applications. |
| `src/pages/admin/ProductsManagement.tsx` | Edited | Remove example prices and quantities and enforce valid edits with conflict feedback. |
| `src/pages/CartPage.tsx` | Edited | Improve responsive cart actions, headings and empty-state navigation. |
| `src/pages/CheckoutPage.tsx` | Edited | Translate order conflicts, limits and unavailable checkout safely. |
| `src/pages/ConsultationPage.tsx` | Edited | Explain immediate audio, require consent and make summary sharing optional. |
| `src/pages/ForgotPasswordPage.tsx` | Edited | Use shared navigation, reset throttling and non-enumerating feedback. |
| `src/pages/HomePage.tsx` | Edited | Coordinate hero, real data, empty catalog and consolidated steps. |
| `src/pages/LegalPage.tsx` | Edited | Describe data handling and link between legal and contact pages. |
| `src/pages/LoginPage.tsx` | Edited | Improve password-manager support, generic feedback and validated return navigation. |
| `src/pages/NotFoundPage.tsx` | Edited | Keep the bilingual fallback readable at narrow widths. |
| `src/pages/OrderDetailPage.tsx` | Edited | Scope asynchronous results to the current account and order and constrain images. |
| `src/pages/OrdersPage.tsx` | Edited | Keep results per UID and distinguish loading, failure and empty history. |
| `src/pages/pharmacist/ConsultationRoom.tsx` | Edited | Remove the standalone notes editor and gate the report form by patient consent. |
| `src/pages/pharmacist/PharmacistProfile.tsx` | Edited | Remove unused presentation imports. |
| `src/pages/ProductPage.tsx` | Edited | Handle product loading, missing and error states and validate imagery. |
| `src/pages/ProfilePage.tsx` | Edited | Remove unused profile imports. |
| `src/pages/RegisterPage.tsx` | Edited | Use password feedback, contact-only pharmacist verification and email verification notices. |
| `src/pages/StorePage.tsx` | Edited | Separate loading, retry, empty inventory and search results with available filters. |
| `src/services/admin.ts` | Edited | Record privileged account, doctor and approval mutations. |
| `src/services/appCheck.ts` | Added | Lazily initialize optional web attestation and supply explicit REST proof headers. |
| `src/services/audit.ts` | Added | Write minimal server-timestamped administrative events in batches or transactions. |
| `src/services/auth.ts` | Edited | Support contact applications without files and post-registration verification email. |
| `src/services/catalog.ts` | Edited | Request active catalog projections and real price bounds, use timeouts and attach optional proof. |
| `src/services/consultations.ts` | Edited | Bind consent and rate counter to intake, handle concurrent call changes and audit removals. |
| `src/services/contact.ts` | Edited | Keep detailed contact-fetch failures out of production logs. |
| `src/services/doctorPortal.ts` | Edited | Validate doctor credentials and record assigned roles. |
| `src/services/firebase.ts` | Edited | Start optional app attestation and limit diagnostics to development. |
| `src/services/orders.ts` | Edited | Use trusted checkout, account-safe reads, validated status updates and transactional deletion. |
| `src/services/products.ts` | Edited | Align active queries, image recovery, edit conflict checks and event logging. |
| `src/services/webrtc.ts` | Edited | Return generic call errors and keep connection details in development. |
| `src/types/index.ts` | Edited | Model review method and consent-derived report availability. |
| `src/utils/safeImage.ts` | Added | Allow only bounded raster data, local paths or HTTPS image URLs without credentials. |
| `storage.rules` | Edited | Limit legacy access by identity, claim, path, type, metadata and file size. |
| `tsconfig.app.json` | Edited | Permit source extension imports shared by Vite and the locale check. |
| `vercel.json` | Edited | Align API routing and browser policies with auth, optional app proof and audio. |
