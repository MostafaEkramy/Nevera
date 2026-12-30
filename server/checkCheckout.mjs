// Only the configured production build has authority to check this connection.
// Use random non-existent records. Never create an order or inspect customer data.
if (process.env.VERCEL_ENV === 'production' && process.env.VITE_FIREBASE_PROJECT_ID) {
  const { getAuth } = await import('firebase-admin/auth');
  const { checkoutServices } = await import('./checkoutIdentity.mjs');
  const uid = 'checkout-check-' + crypto.randomUUID();
  let step = 'configuration';
  let database;
  try {
    const { app, db } = checkoutServices();
    database = db;
    step = 'identity exchange';
    await app.options.credential.getAccessToken();
    step = 'Auth lookup';
    try {
      await getAuth(app).getUser(uid);
      throw new Error('Unexpected record');
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
    }
    step = 'Firestore transaction';
    await db.runTransaction(async tx => {
      const marker = await tx.get(db.doc('checkoutLimits/' + uid));
      if (marker.exists) throw new Error('Unexpected record');
    }, { maxAttempts: 2 });
    console.log('Checkout identity, Auth lookup and Firestore transaction verified.');
  } catch (error) {
    // Provider exceptions can include credentials and request metadata.
    const code = String(error.code ?? error.response?.status ?? '');
    console.error('Checkout preflight failed during', step, /^[a-z0-9_/-]{1,50}$/i.test(code) ? code : '');
    process.exitCode = 1;
  } finally {
    await database?.terminate();
  }
}
