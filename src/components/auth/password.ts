// Keep the signup minimum aligned with the Firebase project password policy.
// Existing accounts can continue to sign in and reset their credentials.
export const SIGNUP_MIN_LENGTH = 15;

export function passwordStrength(password: string) {
  const chars = Array.from(password);
  const unique = new Set(chars).size;
  if (chars.length < SIGNUP_MIN_LENGTH || unique < 6) return 'weak';
  return chars.length >= 20 && unique >= 10 ? 'strong' : 'fair';
}

export function signInDestination(path: unknown): string {
  // Accept a local route pathname only. Never forward a URL or query from state.
  return typeof path === 'string' && /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(path) ? path : '/';
}
