import { Firestore } from '@google-cloud/firestore';
import { getVercelOidcToken } from '@vercel/oidc';
import { initializeApp } from 'firebase-admin/app';
import { IdentityPoolClient } from 'google-auth-library';

let services;

// No user-managed service key. Google verifies issuer, audience, owner,
// project and production subject before issuing a short-lived access token.
export function checkoutServices() {
  if (services) return services;
  const {
    VITE_FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: account,
    GCP_WORKLOAD_IDENTITY_PROVIDER: provider, VERCEL_ENV: environment,
  } = process.env;
  if (environment !== 'production' || process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST || !projectId ||
      !account?.endsWith('@' + projectId + '.iam.gserviceaccount.com') ||
      !/^projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider ?? '')) {
    throw new Error('Checkout identity unavailable');
  }
  const authClient = new IdentityPoolClient({
    audience: '//iam.googleapis.com/' + provider,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: 'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' +
      account + ':generateAccessToken',
    service_account_impersonation: { token_lifetime_seconds: 900 },
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  const credential = {
    async getAccessToken() {
      const { token } = await authClient.getAccessToken();
      const expires = authClient.credentials.expiry_date;
      if (!token || !expires || expires <= Date.now()) throw new Error('Credential unavailable');
      return { access_token: token, expires_in: Math.floor((expires - Date.now()) / 1000) };
    },
  };
  const db = new Firestore({ projectId, authClient });
  const app = initializeApp({ projectId, credential }, 'checkout');
  services = { app, db };
  return services;
}
