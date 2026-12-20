import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

export function localEndpoint(name) {
  const value = process.env[name] ?? '';
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(value)) throw new Error(`Set ${name} to a local emulator.`);
  return new URL('http://' + value);
}

// Route only the app's Firebase bootstrap to an emulator-connected SDK instance.
// Everything above that boundary uses the same modules as the registration and admin screens.
export async function appModules(t, app, mockUid) {
  const virtualId = '\0verification-emulator';
  const server = await createServer({
    configFile: false, envDir: false, appType: 'custom',
    resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'verification-emulator', enforce: 'pre',
      resolveId(id, importer) {
        if (id === './firebase' && importer?.replaceAll('\\', '/').includes('/src/services/')) return virtualId;
      },
      load(id) {
        if (id === virtualId) return `
          import { getApp } from 'firebase/app';
          import { getAuth } from 'firebase/auth';
          import { getFirestore } from 'firebase/firestore';
          export const app = getApp(${JSON.stringify(app.name)});
          export const auth = ${mockUid ? JSON.stringify({ currentUser: { uid: mockUid } }) : 'getAuth(app)'};
          export const db = getFirestore(app);
          export const realtimeDb = null;
        `;
      },
    }],
  });
  t.after(() => server.close());
  return server;
}
