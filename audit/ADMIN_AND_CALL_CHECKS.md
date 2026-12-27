# Admin, numeric fields and incoming calls

## Recheck before releasing

- Run `npm run build`, `npm run lint`, then `node --test audit/tests/digits.test.mjs audit/tests/age-input.test.mjs audit/tests/price-input.test.mjs`.
- Use the demo project only for test writes. With Firebase CLI and Java available, run the following command from the repository root.

```sh
firebase emulators:exec --config firebase.emulators.json --only auth,firestore --project demo-nevera-verification "node --test --test-concurrency=1 audit/tests/admin-deletion.emulator.test.mjs audit/tests/verification-flow.emulator.test.mjs audit/tests/consultation-queue.emulator.test.mjs audit/tests/consultation-rating.emulator.test.mjs audit/tests/doctor-workflow.emulator.test.mjs"
```

- In separate local test sessions, open the store as an approved pharmacist and Contact as another. Request a consultation as a customer. Check that the same single bottom-right card stays visible when entering and leaving the dashboard. Skip on one client, then cancel from the customer. Repeat with two simultaneous accepts. Only the winner should enter the room. Check incoming audio on both clients, hang up, check rating and report, then accept the next request on the other account.
- At 390 and 1280 pixels in both languages, check the protected admin badge, lack of row controls, editable customer phone, and the delete confirmation. Paste mixed digits such as ١۲3 in phone and stock inputs. Confirm arrows and pasted decimals such as ۲٣٫٧٥ work in price fields. Leave passwords and email identifiers unchanged.

## Data boundaries

Deploy `firestore.rules` separately from the web app to enforce account protection at the database. Compare against the current release before publishing. All administrators should have an admin profile marker in their user record for protection when viewed by another administrator. A trusted claim is still required for privileges unless the primary verified identity is used. A client cannot inspect another user's Auth claims.

| Admin action | Firestore deletion | Retained |
| --- | --- | --- |
| Delete user profile | User record, customer and pharmacist profiles, verification manifest and chunks, matching doctor link and directory entry | Authentication identity and separate historical records |
| Remove doctor | Directory entry and account mapping | Linked profile is disabled, past bookings and prescriptions remain |
| Delete finished or cancelled consultation | Consultation including report and rating, intake and signaling | Doctor appointment |
| Delete product, brand or category | Selected document including embedded images | Other records and historical orders |

Deletion does not purge historical Cloud Storage objects, browser copies or previously cached assets. An already open tab may need a refresh. Never use a real patient's records for these tests.
