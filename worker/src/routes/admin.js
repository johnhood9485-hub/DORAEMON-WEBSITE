const json = (data, status = 200) => Response.json(data, { status });

export async function adminPaymentRoutes(request, env, path, requireAdmin) {
  let admin;
  try { admin = await requireAdmin(request, env); } catch { admin = null; }
  if (!admin?.email) return json({ error: 'Admin denied' }, 403);

  if (path === '/api/admin/payments' && request.method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT p.order_id,p.discord_user_id,p.guild_id,p.amount,p.utr,p.status,p.ai_status,p.bank_status,p.admin_status,a.risk_level,a.extracted_amount,a.extracted_utr,a.findings
      FROM upi_payments p LEFT JOIN ai_payment_checks a ON a.id=(SELECT MAX(x.id) FROM ai_payment_checks x WHERE x.order_id=p.order_id)
      WHERE p.status='pending' ORDER BY p.created_at DESC LIMIT 100`).all();
    return json(results);
  }
  if (path === '/api/admin/payments/evidence' && request.method === 'GET') {
    const orderId = new URL(request.url).searchParams.get('orderId');
    if (!orderId || !/^[a-f0-9-]{36}$/i.test(orderId)) return json({ error: 'Invalid order ID' }, 400);
    const row = await env.DB.prepare('SELECT evidence_key FROM upi_payments WHERE order_id=?').bind(orderId).first();
    if (!row?.evidence_key) return json({ error: 'Evidence not found' }, 404);
    const object = await env.EVIDENCE_BUCKET.get(row.evidence_key);
    if (!object) return json({ error: 'Evidence not found' }, 404);
    return new Response(object.body, { headers: { 'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
  }

  if (['/api/admin/payments/approve','/api/admin/payments/reject'].includes(path) && request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
    if (typeof body.orderId !== 'string' || !/^[a-f0-9-]{36}$/i.test(body.orderId)) return json({ error: 'Invalid order' }, 400);
    const now = Math.floor(Date.now() / 1000);
    if (path.endsWith('/reject')) {
      const reason = String(body.reason || 'Rejected').slice(0, 250);
      const result = await env.DB.prepare("UPDATE upi_payments SET status='rejected',admin_status='rejected',rejection_reason=?,verified_at=?,verified_by=? WHERE order_id=? AND status='pending'")
        .bind(reason,now,admin.email,body.orderId).run();
      if (!result.meta?.changes) return json({ error: 'Order is not pending' }, 409);
      await env.DB.prepare("INSERT INTO payment_audit(order_id,actor,action,details,created_at) VALUES(?,?,'REJECTED',?,?)").bind(body.orderId,admin.email,reason,now).run();
      return json({ success: true, status: 'rejected' });
    }

    const payment = await env.DB.prepare(`SELECT p.*,pl.duration_days,a.risk_level,a.extracted_amount,a.extracted_utr
      FROM upi_payments p JOIN premium_plans pl ON pl.id=p.plan_id
      JOIN ai_payment_checks a ON a.id=(SELECT MAX(x.id) FROM ai_payment_checks x WHERE x.order_id=p.order_id)
      WHERE p.order_id=? AND p.status='pending' AND p.bank_status='verified' AND p.utr IS NOT NULL`).bind(body.orderId).first();
    if (!payment) return json({ error: 'Trusted bank confirmation or AI review missing' }, 409);
    if (payment.extracted_amount !== payment.amount || !payment.extracted_utr || payment.extracted_utr.toUpperCase() !== payment.utr.toUpperCase() || payment.risk_level === 'high') return json({ error: 'Evidence mismatch; manual investigation required' }, 409);

    const results = await env.DB.batch([
      env.DB.prepare("UPDATE upi_payments SET status='approved',admin_status='approved',verified_at=?,verified_by=? WHERE order_id=? AND status='pending' AND bank_status='verified'").bind(now,admin.email,body.orderId),
      env.DB.prepare(`INSERT INTO premium_subscriptions(discord_user_id,guild_id,plan_id,starts_at,expires_at,status,source_order_id)
        SELECT p.discord_user_id,p.guild_id,p.plan_id,?,?+pl.duration_days*86400,'active',p.order_id FROM upi_payments p JOIN premium_plans pl ON pl.id=p.plan_id
        WHERE p.order_id=? AND p.status='approved' AND p.verified_by=? ON CONFLICT(source_order_id) DO NOTHING`).bind(now,now,body.orderId,admin.email),
      env.DB.prepare("INSERT INTO payment_audit(order_id,actor,action,details,created_at) VALUES(?,?,'APPROVED','Bank verified and admin approved',?)").bind(body.orderId,admin.email,now),
    ]);
    if (!results[0]?.meta?.changes) return json({ error: 'Order already processed' }, 409);
    return json({ success: true, status: 'approved_pending_bot_sync' });
  }
  return json({ error: 'Not found' }, 404);
}
