# Firebase usage changes

## Public catalog

- Home requests up to six active items. The default store loads twelve at a time as the user scrolls. The related-items query reads up to five matching documents to exclude the current item and show up to four. All three paths read featured items first, with document ID as the cursor. The admin form writes an explicit boolean for `featured`. Keep that field on imported products too.
- The public product list uses a [Firestore field projection](https://firebase.google.com/docs/firestore/reference/rest/v1/StructuredQuery) under existing public read rules. It omits the gallery. Search, filters and non-default ordering use a cached text and numeric index of **all** active products to preserve bilingual matching across page boundaries. This saves bytes, but each matched document read still counts. A full default page uses an additional count query for the results label. Empty queries may also consume a read.
- The public cache coalesces concurrent reads, keeps up to 24 keys for two minutes and persists up to about 750,000 characters in browser storage. The current browser invalidates cached listings on successful catalog edits and checkout. Other visitors can see old listings for up to the cache lifetime on a new navigation. An already open page is a snapshot. The order transaction still reads prices and stock directly from Firestore.
- Public metadata, admin lists and pharmacist recommendations no longer require galleries. Opening a product or its editor still fetches the gallery. No production backfill, Firebase Storage, service account, index or rule change is required.
- New uploads use WebP with JPEG fallback. A normal admin save creates a preview of the first photo up to 360 pixels on its long side, capped at 32,000 data URL characters. New orders use the saved preview when present. Old orders and originals remain unchanged.
- Existing inline images use `/api/product-thumb` on Vercel, with the existing project ID in the function environment. A cache miss can read the entire legacy images array for one product before creating the preview. For indexed search results with a saved preview, the function requests only that preview and the active flag. Previews have a versioned URL and are public. A cached URL can keep serving a previously public image after deletion until cache expiry. There is no private document access in this function. No remote user URL is fetched.
- Vite static preview does not run Vercel functions. If the thumbnail service fails, a visible card can fall back to its original image, costing another document read. Monitor Vercel function invocations, 4xx/5xx responses, cache hits and Firestore reads and egress. Compare comparable traffic windows before claiming monthly savings.

## Measurements

The five public first-image data URLs measured 443,363 ASCII characters combined. Running the new handler locally returned 73,572 WebP bytes, 83.4% smaller **for these image representations only**. This comparison excludes HTTP compression, document metadata, CDN cache misses and detail page requests. It does not predict Firebase billing or claim a 94% reduction. With the five-item catalog, the first home visit issued two projected queries. Switching between home and store at 390 and 1280 pixels in both languages reused the same cached list during the browser test.

## Consultations

The queue and audio controls now subscribe to status without re-reading private intake on every change. The assigned pharmacist's room listens for intake corrections while assigned. Firestore-only presence no longer writes a timestamp each visible minute. Offline detection on page exit remains best effort when Realtime Database is not configured. Consecutive ICE candidates are batched for up to 60 ms. See [optional TURN setup](TURN.md) for configuration and limitations.

## Local checks

Use a clean demo emulator on port 8380 with the Firebase CLI and Java installed. The catalog test seeds 28 active fixtures and one inactive fixture. Never point it at production.

```sh
npm ci
npm run build
npm run lint
node --test audit/tests/product-thumb.test.mjs audit/tests/turn.test.mjs
firebase emulators:exec --config firebase.emulators.json --only firestore --project demo-nevera-verification "node --test --test-concurrency=1 audit/tests/catalog.emulator.test.mjs audit/tests/consultation-queue.emulator.test.mjs"
```

On a Vercel deployment, check that the homepage shows at most six products, that later store pages contain no repeated IDs, and that the image responses are WebP. Open a detail page and check the gallery. Revisit both pages before the cache expires. Test on a narrow Arabic viewport and a wide English viewport. To check fallback, block only the thumbnail route locally and confirm the individual original appears. No live checkout or patient call is required for these checks.
