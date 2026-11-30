// INTEGRATION CONTRACTS — connect to your EXISTING Discord OAuth/session system.
export async function getDiscordUser(request, env) {
  // Validate the existing signed, HttpOnly session cookie, expiry and Discord user ID.
  // Return { id: "Discord user ID" } only after server-side validation.
  throw new Error("Connect getDiscordUser() to existing Discord OAuth session");
}
export async function requireAdmin(request, env) {
  // Validate existing admin session / Cloudflare Access JWT and server-side allowlist.
  // Return { email: "verified-admin@example.com" }.
  throw new Error("Connect requireAdmin() to existing admin authentication");
}
