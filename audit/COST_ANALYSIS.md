# NEVERA Cost and Resource Analysis

The owner confirmed the Firebase Spark plan. Live usage, Vercel plan, region and billing dashboards were unavailable. Monetary totals are **NOT TESTED**.

## Workload assumptions

This planning model assumes one customer login/session per daily active user and one catalog query per session. It is a lower-bound model from the current client code, not observed usage. Let:

- `D` = daily active customer sessions.
- `P` = number of active product documents returned by one catalog query. The current catalog query reads all active products.
- `C` = consultation requests/day.
- `F` = active pharmacist browser listeners receiving each waiting item.
- `O` = orders/day and `I` = average distinct stock documents updated per order.

Estimated Firestore reads before other page queries are approximately `3D + P×D + C×F`, plus admin/history reads. The three per-session reads represent the initial user document fetch, its initial live listener snapshot, and one customer profile fetch. For pharmacist/admin sessions the role-specific reads differ. The `C×F` term models queue listener fanout and can vary with listener state and queue size.

Estimated writes include approximately `2C` to create a consultation and private intake, plus approximately `O×(1+I)` for each order and stock documents, plus lifecycle/report/profile writes. Actual billable units depend on each transaction, listener, and data shape.

## Relative usage examples

| Scenario | Profile/session read baseline | Catalog reads (one query/session) | Consultation writes | Other costs |
|---|---:|---:|---:|---|
| 100 daily active users | ~300 reads/day | `100×P` reads/day | `2C` plus lifecycle writes | Queue fanout, orders, admin queries, and file storage are additional. |
| 1,000 daily active users | ~3,000 reads/day | `1,000×P` reads/day | `2C` plus lifecycle writes | Full catalog query means `P` is charged per catalog load. |
| 10,000 daily active users | ~30,000 reads/day | `10,000×P` reads/day | `2C` plus lifecycle writes | The profile baseline alone uses 60% of the published Spark 50k daily read quota; catalog/fanout can exceed it. |
| 1,000 concurrent active users | ~3,000 reads for one session by each user | `1,000×P` reads | Depends on sessions/actions | Concurrent Firestore listeners and connected pharmacist browsers add fanout/connection demand. This is not a load-test result. |

Spark includes a daily Firestore allowance of 50,000 document reads and 20,000 writes. Realtime Database allows 100 simultaneous connections on this plan. The project dashboard shows actual consumption. [Firestore quotas](https://firebase.google.com/docs/firestore/quotas), [Realtime Database limits](https://firebase.google.com/docs/database/usage/limits).

## Storage and hosting

- Registration saves three verification files in Firestore, each up to 10 MiB before compression. Three maximum-size incompressible files need approximately 40 MiB of Base64 text plus document and index overhead. Three small single-part files use six document writes on a successful first attempt (three parts, one manifest, one user and one pharmacist profile). Three maximum-size files use up to 84 writes. An administrator downloading one file reads one manifest and that file's 1–27 parts. Rule lookups and retries can add usage.
- Automatic retention for verification files and signaling records has not been verified. Deleting a completed new-format pharmacist account through the administration screen includes cleanup of its file parts. Abandoned registrations and historical Storage objects require a separate retention decision.
- Vercel plan, bandwidth quota, cache behavior, and actual transfer usage were not accessible. Static image traffic and Firebase SDK bundles are likely the main bandwidth consumers.
- No Cloud Functions are currently deployed in this repository. A trusted checkout or rate limiter would add service usage and possibly require a paid Firebase plan; none was introduced.

## Likely first quota pressure

The full catalog is fetched for browsing and several admin/history paths read unbounded collections. Consultation queue listeners multiply reads by the number of connected approved pharmacists. If more than 100 clients connect to RTDB on a Spark project, its published simultaneous connection limit is a direct constraint; it is a connection limit, not a 100-visitor website cap.

The estimates above use documented limits and application behavior. Project usage, storage consumption, Vercel traffic and billing exports were unavailable for measurement.
