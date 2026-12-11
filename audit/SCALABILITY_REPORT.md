# NEVERA Scalability Report

**Capacity verdict:** **NOT TESTED**. No 100–5,000 user load test was run, and Vercel/Firebase project metrics and plan settings were not available. A successful static build does not establish concurrent capacity.

## Architecture and likely constraints

- Static pages are served through Vercel; the browser directly accesses Firebase. There is no application server, queue worker, or Cloud Function in the repository.
- Each approved pharmacist browser opens a real-time Firestore listener for waiting consultations. Every matching queue update can fan out to each pharmacist listener.
- The consultation flow writes a public queue record and private intake record. Pharmacist claims update a consultation and pharmacist profile in a transaction.
- The client still reads the entire active product catalog and unbounded user/order/history lists in several admin screens.
- Audio calls create peer-to-peer sessions; website user capacity and simultaneous-call capacity are separate questions.
- If the project uses Firebase Spark, the published Realtime Database limit is 100 simultaneous connections. This is a limit on RTDB connections, not necessarily all website visitors. A larger number of pharmacist clients or any other RTDB-connected clients can reach it first.
- Firebase Spark Firestore quotas include 50,000 document reads/day and 20,000 writes/day. Actual plan and usage were not accessible. Queue fanout and unbounded lists can exhaust reads well before static hosting capacity is known.
- No TURN service or connection relay is configured, so simultaneous calls can fail behind restrictive NAT/firewalls. No number of concurrent calls is certified.

## Requested concurrency scenarios

The accompanying k6 script models one public-page navigation about every 15 seconds per VU. That corresponds to approximately 1/15 request per second per active VU, before response time. It tests static SPA pages only; it does not sign into Firebase, query Firestore, submit orders, open listeners, or create WebRTC calls.

| Concurrent VUs | Approx. static requests/sec | Average / P95 | Error rate | CPU / memory / DB | Status / likely constraint |
|---:|---:|---|---|---|---|
| 100 | 6.7 | NOT TESTED | NOT TESTED | NOT TESTED | k6 unavailable; Firebase project/host metrics unavailable. |
| 500 | 33 | NOT TESTED | NOT TESTED | NOT TESTED | k6 unavailable; queue listener read fanout not simulated. |
| 1,000 | 67 | NOT TESTED | NOT TESTED | NOT TESTED | Primary target is unverified; Spark RTDB connection and Firestore read limits may constrain connected pharmacist clients. |
| 2,000 | 133 | NOT TESTED | NOT TESTED | NOT TESTED | Beyond target; no test. |
| 5,000 | 333 | NOT TESTED | NOT TESTED | NOT TESTED | Stress scenario is scripted only; no test or capacity claim. |

## First likely bottlenecks

1. **Realtime Database concurrent connections:** the owner confirmed Spark. Its 100 simultaneous RTDB connections are a potential bottleneck. The active connection count has not been measured.
2. **Firestore read fanout and free-tier quotas:** pharmacist queue listeners observe waiting documents; a single request can generate reads across several listeners. Dashboard aggregation is improved, but product and history/admin list reads remain unbounded.
3. **Catalog and admin scans:** loading the full active catalog and all rows causes query cost, browser memory, and render time to increase with collection size.
4. **Voice calls:** STUN-only peer-to-peer connectivity has no relay/recovery path. Call capacity depends on clients' network paths and is not inferred from page concurrency.
5. **Checkout race/integrity:** current browser-side stock reservation is not an authoritative trusted service. Concurrent transactions may contend and direct client writes can bypass intended price/order calculations.

## Improvements included

- Queue claim reads are ordered and page-bounded, active-call reads are status-scoped, and queue/active-call indexes are checked in.
- Admin dashboard counts use Firestore aggregation queries and retrieve only the five newest orders.
- Recurring customer queue polling was removed.
- Remaining unbounded catalog, history, and management lists are documented rather than silently truncated, because the current UI has no complete pagination flow.

## Capacity testing requirements

Run the script against a dedicated local preview or explicitly authorized staging site. A staging test for business flows must also use a dedicated Firebase test project, test users, seeded test data, quotas reviewed in advance, and call/media infrastructure specifically intended for load testing. Separate tests are needed for Firestore writes/queue listener fanout and concurrent WebRTC sessions. Do not use production for stress, spike, or soak tests.

References: [Firebase pricing](https://firebase.google.com/pricing/) and [Realtime Database usage limits](https://firebase.google.com/docs/database/usage/limits).
