// Manual payment review is fail-closed until real server-side admin authentication exists.
const json = (data, status = 200) => Response.json(data, { status });

export async function reviewUPIPayment(request, env, orderId) {
  const { requireAdmin } = await import('../middleware/adminOnly.js');
  const admin = await requireAdmin(request, env);
  if (!admin) return json({ error: 'Admin authentication is not configured; payment review is disabled.' }, 503);
  if (!/^[0-9a-f-]{36}$/i.test(orderId || '')) return json({ error: 'Invalid order ID.' }, 400);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid JSON.' }, 400); }
  if (!['approve', 'reject'].includes(body?.action)) return json({ error: 'Action must be approve or reject.' }, 400);
  if (body.action === 'approve' && body.confirmedReceived !== true) {
    return json({ error: 'Confirm that the amount, UTR, and recipient were independently verified.' }, 400);
  }

  const status = body.action === 'approve' ? 'verified' : 'rejected';
  const payment = await env.DB.prepare("SELECT order_id, discord_user_id, guild_id, plan_id FROM upi_payments WHERE order_id = ? AND status = 'submitted'").bind(orderId).first();
  if (!payment) return json({ error: 'Submitted payment not found.' }, 404);

  // D1 batch is atomic: approval, subscription grant, and audit metadata change together.
  const timestamp = Math.floor(Date.now() / 1000);
  const statements = [
    env.DB.prepare("UPDATE upi_payments SET status = ?, verified_at = ?, verified_by = ? WHERE order_id = ? AND status = 'submitted'").bind(status, timestamp, admin.id, orderId),
  ];
  if (body.action === 'approve') {
    statements.push(env.DB.prepare('INSERT INTO premium_subscriptions (discord_user_id, guild_id, plan_id, starts_at, expires_at, status) SELECT ?, ?, ?, ?, ? + (duration_days * 86400), \'active\' FROM premium_plans WHERE id = ? AND active = 1')
      .bind(payment.discord_user_id, payment.guild_id, payment.plan_id, timestamp, timestamp, payment.plan_id));
  }
  const results = await env.DB.batch(statements);
  if (!results[0]?.meta?.changes) return json({ error: 'Payment was already reviewed.' }, 409);
  return json({ success: true, status });
}
