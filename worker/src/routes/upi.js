// UPI QR + manual review flow. This remains fail-closed until Discord authentication
// and admin authorization are implemented in middleware/authentication.js/adminOnly.js.
const json = (data, status = 200) => Response.json(data, { status });
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function readJson(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().includes('application/json')) return null;
  try { return await request.json(); } catch { return null; }
}

function makePaymentLink(settings, amountPaise, orderId) {
  const params = new URLSearchParams({
    pa: settings.upi_id,
    pn: settings.account_name,
    am: (amountPaise / 100).toFixed(2),
    cu: 'INR',
    tn: `DORAEMON ${orderId}`,
  });
  return `upi://pay?${params.toString()}`;
}

export async function createUPIOrder(request, env) {
  // Never accept a Discord user ID from the request body as proof of identity.
  const { getAuthenticatedUser } = await import('../middleware/authentication.js');
  const user = await getAuthenticatedUser(request, env);
  if (!user) return json({ error: 'Discord login is required before UPI checkout can be enabled.' }, 503);

  const body = await readJson(request);
  if (!body || !Number.isSafeInteger(body.planId) || body.planId < 1 || typeof body.guildId !== 'string' || !/^\d{17,20}$/.test(body.guildId)) {
    return json({ error: 'A valid planId and Discord guildId are required.' }, 400);
  }
  if (!Array.isArray(user.guildIds) || !user.guildIds.includes(body.guildId)) return json({ error: 'You do not have access to this server.' }, 403);

  const plan = await env.DB.prepare('SELECT id, name, price, duration_days FROM premium_plans WHERE id = ? AND active = 1').bind(body.planId).first();
  if (!plan) return json({ error: 'Invalid or inactive plan.' }, 404);
  const settings = await env.DB.prepare('SELECT upi_id, account_name, qr_image_url FROM upi_settings WHERE id = 1 AND enabled = 1').first();
  if (!settings || !/^[\w.-]+@[\w.-]+$/.test(settings.upi_id) || !settings.account_name) return json({ error: 'UPI payments are not configured.' }, 503);

  const orderId = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO upi_payments (order_id, discord_user_id, guild_id, plan_id, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(orderId, user.id, body.guildId, plan.id, plan.price, 'pending', nowSeconds()).run();

  return json({
    orderId,
    plan: plan.name,
    amount: (plan.price / 100).toFixed(2),
    currency: 'INR',
    upiId: settings.upi_id,
    accountName: settings.account_name,
    qrImage: settings.qr_image_url || null,
    paymentLink: makePaymentLink(settings, plan.price, orderId),
    status: 'pending',
    note: 'Payment is not confirmed until an administrator independently verifies it.',
  }, 201);
}

export async function submitUPIReference(request, env) {
  const { getAuthenticatedUser } = await import('../middleware/authentication.js');
  const user = await getAuthenticatedUser(request, env);
  if (!user) return json({ error: 'Discord login is required before payment references can be submitted.' }, 503);

  const body = await readJson(request);
  if (!body || typeof body.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.orderId) || typeof body.utr !== 'string' || !/^[A-Za-z0-9]{8,30}$/.test(body.utr.trim())) {
    return json({ error: 'Invalid order ID or UTR/reference.' }, 400);
  }
  const order = await env.DB.prepare("SELECT order_id FROM upi_payments WHERE order_id = ? AND discord_user_id = ? AND status = 'pending'")
    .bind(body.orderId, user.id).first();
  if (!order) return json({ error: 'Pending payment order not found.' }, 404);

  try {
    const result = await env.DB.prepare("UPDATE upi_payments SET utr = ?, status = 'submitted' WHERE order_id = ? AND discord_user_id = ? AND status = 'pending'")
      .bind(body.utr.trim(), body.orderId, user.id).run();
    if (!result.meta?.changes) return json({ error: 'Payment reference could not be submitted.' }, 409);
    return json({ success: true, status: 'awaiting_admin_verification' });
  } catch {
    return json({ error: 'This UTR/reference has already been submitted.' }, 409);
  }
}
