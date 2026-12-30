import type { FirebaseApp } from 'firebase/app';

async function start(app: FirebaseApp, siteKey: string) {
  const { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } = await import('firebase/app-check');
  const instance = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
  return async () => (await getToken(instance, false)).token;
}

let ready: Promise<(() => Promise<string>) | null> | undefined;

export function configureAppCheck(app: FirebaseApp) {
  const key = import.meta.env.VITE_APP_CHECK_SITE_KEY?.trim();
  if (key && typeof window !== 'undefined' && !app.options.projectId?.startsWith('demo-')) {
    ready ??= start(app, key).catch(() => null);
  }
}

// SDK reads attach their own token. REST catalog and same-origin API calls need
// an explicit header. Enforcement remains a separate server/console decision.
export async function appCheckHeaders(): Promise<Record<string, string>> {
  const getProof = await ready;
  const proof = await getProof?.().catch(() => null);
  return proof ? { 'X-Firebase-AppCheck': proof } : {};
}
