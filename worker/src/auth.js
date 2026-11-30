// INTEGRATION CONTRACTS. Connect to your existing OAuth and admin session system.
// These fail closed until implemented; never trust a client-supplied user ID.
export async function getDiscordUser(_request, _env) {
  throw new Error('Connect getDiscordUser() to the existing signed Discord OAuth session.');
}

export async function requireAdmin(_request, _env) {
  throw new Error('Connect requireAdmin() to verified server-side admin authentication.');
}
