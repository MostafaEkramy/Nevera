# Optional audio relay

The default deployment uses direct audio and the existing STUN servers. With `VITE_TURN_ENABLED=false` or unset, calls make no credential requests. Batching nearby ICE candidates works in either mode. The app sends a group within 60 ms, flushes immediately when gathering finishes and cancels pending work on hangup.

TURN is useful for peers behind restrictive firewalls. A credential endpoint alone cannot relay audio. No relay was provisioned, no paid service was enabled and no production settings were changed. Use an existing server with sufficient public bandwidth and permission to run [coturn](https://github.com/coturn/coturn/wiki/turnserver) before enabling the feature.

## Setup

1. On a dedicated public IPv4 host with an up-to-date coturn installation, copy [turnserver.conf.example](turnserver.conf.example) **outside git**. Replace both example addresses, the DNS name and TLS certificate paths. Uncomment `static-auth-secret` and set a unique secret of 32 random bytes encoded as hex. Restrict file access to the administrator and service. Synchronize clocks. Allow inbound UDP 3478 and 49160–49259 plus TCP 5349 for TLS. Block outbound private, loopback, link-local, cloud metadata and internal destinations. The [coturn limits](https://github.com/coturn/coturn/blob/master/examples/etc/turnserver.conf) in the template are starting values for staging. Allocations do not equal simultaneous calls.
2. Set `TURN_SHARED_SECRET` to that same secret **only in the Vercel server environment**. Set `TURN_URLS` to the listeners you actually serve, for example `turn:relay.example.com:3478?transport=udp,turns:relay.example.com:5349?transport=tcp`. The endpoint accepts up to four DNS or IPv4 URLs. Never use a `VITE_` prefix for the secret. Keep it out of logs, git and preview projects with untrusted code.
3. Ensure the function can read the project's existing `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY`. Firebase must allow the server-side [account lookup](https://firebase.google.com/docs/reference/rest/auth#section-get-account-info). If key restrictions block this lookup, leave the relay disabled until a properly scoped key is available. Keep existing restrictions in place.
4. Enable `VITE_TURN_ENABLED=true` for both build and runtime in an authorized staging environment. Rebuild and use a [Vercel Node function](https://vercel.com/docs/functions/runtimes/node-js) deployment. Vite's static preview does not execute `api/turn.js`. Apply request limits to `POST /api/turn` at the hosting layer and monitor function invocations and relay traffic before a public rollout.

## Access and limits

The browser sends the Firebase ID token to the same-origin endpoint and requests credentials only at audio initialization. The function obtains the authenticated UID and performs one [Firestore REST read](https://firebase.google.com/docs/firestore/use-rest-api) under that user's security rules. The request selects only the status and participant IDs. It grants credentials exclusively to the patient or assigned pharmacist of an `inCall` session. An ordinary two-party initialization adds two account lookups and two consultation reads when enabled. Rules may add dependent reads. Rejoins repeat those requests. No service account, new database rules or new collections are required.

Credentials use coturn's REST authentication and expire in one hour. They can be reused until expiry even if the call ends earlier. Longer sessions and reconnects near expiry require staging validation. Clients can use the relay alongside direct candidates. They fall back to STUN if credentials cannot be obtained within 3.5 seconds or the browser rejects the configuration. Networks that require TURN may still fail in that case.

## Checks

Run `node --test audit/tests/turn.test.mjs` on Node 24 or newer. These tests use simulated Firebase replies and browser interfaces. They never contact a relay.

For staging, verify a signed-out POST returns 401 and a non-participant or ended call returns 403. Test two authorized users on different networks with direct peer traffic restricted. Confirm a 200 JSON response, an ICE candidate pair using `relay` in browser WebRTC diagnostics, audio in both directions and cleanup on hangup. Do not share credentials, tokens or session traces. Repeat with the relay disabled on a network that supports direct audio. Disable `VITE_TURN_ENABLED` and rebuild to roll back. Live relay connectivity and capacity remain unverified until those checks are performed.
