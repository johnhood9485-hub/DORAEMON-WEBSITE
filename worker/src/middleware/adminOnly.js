// Server-side administrator identity validation is not implemented. Fail closed.
export async function requireAdmin() {
  return null;
}
