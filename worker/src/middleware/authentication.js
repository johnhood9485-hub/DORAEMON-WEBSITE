// Discord OAuth/session validation is not implemented. Fail closed: no identity is
// inferred from client-submitted IDs, and no payment actions work until this is wired.
export async function getAuthenticatedUser() {
  return null;
}
