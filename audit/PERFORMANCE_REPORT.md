# NEVERA Performance Report

**Measurement scope:** production build artifacts and source queries on this workstation. Browser Core Web Vitals and real user traffic were not available.

## Build artifact comparison

| Asset | Baseline raw / gzip | Final raw / gzip | Notes |
|---|---:|---:|---|
| Main entry | 308.05 / 81.99 kB | 276.11 / 74.17 kB | Smaller after page/call split. |
| Firebase vendor | 739.26 / 221.57 kB | 743.43 / 222.70 kB | Still a large initial dependency because Auth/Firestore are global app services. |
| React vendor | Bundled with baseline output | 218.23 / 68.15 kB | Final Vite/Rolldown output groups React separately. |
| Helper chunk | Not separately recorded in baseline | 60.56 / 20.32 kB | Loaded with the public route graph. |
| 3D avatar chunk | 948.13 / 252.39 kB | 943.70 / 250.07 kB | No longer in public entry `modulepreload`; loaded with the pharmacist 3D experience. |

The final built HTML preloads the entry/runtime, React, Firebase, helper, and Button chunks, but not the 3D avatar chunk. Summing those emitted gzip sizes gives about 386.8 kB of initial JavaScript assets. The previous eager consultation/3D route graph included about 556 kB across the three recorded entry/Firebase/Three assets. This is an estimate from build output (about 30% lower); actual browser transfer differs with Brotli, cache, network, and browser scheduling. This is not an LCP measurement.

## Changes implemented

- Lazy-loaded the customer consultation route and audio call interface.
- Removed the explicit Three.js vendor grouping that caused the 3D chunk to be preloaded by the public entry graph.
- Throttled audio analyzer React state updates to at most about 20 updates per second when the signal meaningfully changes.
- Removed the customer-side recurring 3.5-second queue-allocation polling. Pharmacists claim the queue through a real-time listener and transaction.
- Scoped active consultation reads to active statuses, paged queue claim reads in batches of 50 (up to 10 pages per claim attempt), and added composite Firestore indexes.
- Replaced admin dashboard full-collection reads for summary totals with aggregation count queries and fetches only the five latest orders.
- Added a React render error boundary with a reload recovery action.

## Remaining performance risks

- `getProducts()` still reads all active product documents and performs search/filter/sort in memory; `pageSize` and cursor fields are not currently used by the query. This is the first known catalog scaling issue.
- Admin user/pharmacist/order screens and consultation history still fetch unbounded collections. Consultation history also performs a private intake read per result.
- Firebase is part of the core route graph and remains about 223 kB gzip. It has not been split into feature-only SDK imports.
- The 3D chunk remains about 250 kB gzip and Vite still warns about the over-500-kB raw chunk. It is deferred for the public entry page, not removed from the pharmacist experience.
- No image responsive-size or cache-header measurement was performed. The catalog contains remote Unsplash images and user-managed Storage URLs.
- No Lighthouse, WebPageTest, mobile device, CPU-throttle, or slow-network test was available. LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1, TTFB ≤800 ms, and Lighthouse ≥90 are all **NOT TESTED**.

## Verification

- `npm run build`: **PASS**, 2,888 modules; latest build completed in about 0.8 s on this workstation.
- `npm run lint`: exit 0, 72 warnings, 0 errors.
- Built HTML inspection confirms no initial `<link rel="modulepreload">` for the 3D chunk.
- Browser runtime, device timing, Firebase query latency, and performance under concurrency: **NOT TESTED**.
