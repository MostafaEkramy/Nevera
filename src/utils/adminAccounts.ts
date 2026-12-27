export const PRIMARY_ADMIN_EMAIL = 'nevera@gmail.com';

// These markers protect a row from changes. They never grant administrator access.
export function protectedAccount(user: { uid: string; email?: string; role?: string }, actorId?: string) {
  return user.uid === actorId || user.role === 'admin' ||
    user.email?.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}
