// A local guard against repeat submissions only. The identity provider still
// has to enforce abuse protection. Never persist email addresses or passwords.
const maximum = { login: 8, register: 3, reset: 3 };
type Action = keyof typeof maximum;
const attempts: Record<Action, number[]> = { login: [], register: [], reset: [] };

export function allowAttempt(action: Action, now = Date.now()) {
  const recent = attempts[action].filter(at => now >= at && now - at < 60_000);
  if (recent.length >= maximum[action]) return false;
  attempts[action] = [...recent, now];
  return true;
}
