# NEVERA Load Test Report

**Run status:** **NOT TESTED**. `k6` is not installed and no authorized staging target was configured. No traffic was sent to Firebase or production.

## Test artifact

Executable script: [k6.js](load/k6.js). It defaults to `http://127.0.0.1:4173`, blocks external targets unless `ALLOW_EXTERNAL_TARGET=true`, and requests only `/`, `/store`, and `/contact`. It checks HTTP 200 and HTML content type and defines failure/P95/check thresholds. The script does not exercise Auth, Firestore, Storage, RTDB, checkout, or WebRTC.

## Scenarios included in the script

| Mode | Virtual users / stages | Duration | Status |
|---|---|---:|---|
| Smoke | 1 constant VU | 30 s | NOT TESTED |
| Load | Ramp to 100, 500, then 1,000; hold 1,000 | 35 min | NOT TESTED |
| Stress | Ramp 1,000 → 2,000 → 5,000 | 20 min | NOT TESTED |
| Spike | 100 → 1,000 in 10 s; hold | About 5 min 40 s | NOT TESTED |
| Soak | 1,000 constant VUs | 4 h | NOT TESTED |
| Recovery | Load to 1,000, drop to 0, return to 1,000 | About 11 min 10 s | NOT TESTED |

All result fields—average, P50, P95, P99, requests/sec, error rate, CPU/memory, recovery time, Firebase reads/writes—are **NOT TESTED**. The script is static-host smoke/load coverage only and cannot establish data integrity or privacy under concurrent transactions.

## Reproduction on local preview

1. Install k6 from its official distribution using your normal workstation package process.
2. In one terminal, build and serve the production bundle:

   ```powershell
   npm run build
   npm run preview -- --host 127.0.0.1 --port 4173
   ```

3. In another terminal, run a selected mode:

   ```powershell
   k6 run -e TEST_MODE=smoke audit/load/k6.js
   k6 run -e TEST_MODE=load audit/load/k6.js
   k6 run -e TEST_MODE=stress audit/load/k6.js
   k6 run -e TEST_MODE=spike audit/load/k6.js
   k6 run -e TEST_MODE=soak audit/load/k6.js
   k6 run -e TEST_MODE=recovery audit/load/k6.js
   ```

For an authorized staging host only, set `BASE_URL=https://...` and `ALLOW_EXTERNAL_TARGET=true` explicitly. Review hosting quotas first. Do not run stress/spike/soak modes against production or shared Firebase services.

## Acceptance criteria

The script declares `<1%` request failures, P95 `<500 ms`, and checks `>99%`. These thresholds have no observed results yet. Firebase query, permission, and data-integrity acceptance must be tested separately with the Firebase Emulator Suite or a dedicated staging project.
