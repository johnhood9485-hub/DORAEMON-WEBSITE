const json = (data, status = 200) => Response.json(data, { status });

// Example HMAC scheme only. Use only if your provider documents this exact format.
async function verifyHmac(secret, timestamp, raw, signature) {
  if (!/^\d{10}$/.test(timestamp || '') || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || !/^[a-f0-9]{64}$/i.test(signature || '')) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`));
  const expected = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(signature.toLowerCase());
  return a.length === b.length && crypto.subtle.timingSafeEqual ? crypto.subtle.timingSafeEqual(a, b) : expected === signature.toLowerCase();
}

export async function bankWebhook(request, env) {
  if (!env.BANK_WEBHOOK_SECRET) return json({ error: 'Provider not configured' }, 503);
  const raw = await request.text();
  if (!await verifyHmac(env.BANK_WEBHOOK_SECRET, request.headers.get('X-Bank-Timestamp'), raw, request.headers.get('X-Bank-Signature'))) return json({ error: 'Invalid provider signature' }, 401);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(event.transaction_id || '') || !/^[A-Za-z0-9]{8,30}$/.test(event.utr || '') || !Number.isSafeInteger(event.amount) || event.amount <= 0 || event.currency !== 'INR' || typeof event.recipient_verified !== 'boolean' || !['SUCCESS','FAILED'].includes(event.status) || !Number.isSafeInteger(event.received_at)) return json({ error: 'Invalid normalized transaction event' }, 400);
  try {
    await env.DB.prepare(`INSERT INTO bank_transactions(provider_transaction_id,utr,amount,currency,recipient_verified,transaction_status,received_at) VALUES(?,?,?,?,?,?,?)`)
      .bind(event.transaction_id,event.utr,event.amount,event.currency,event.recipient_verified ? 1 : 0,event.status,event.received_at).run();
  } catch { return json({ error: 'Duplicate provider transaction' }, 409); }
  if (event.status !== 'SUCCESS' || !event.recipient_verified) return json({ received: true, matched: false });
  const payment = await env.DB.prepare("SELECT order_id FROM upi_payments WHERE utr=? AND amount=? AND status='pending' AND evidence_key IS NOT NULL AND bank_status='unverified'")
    .bind(event.utr,event.amount).first();
  if (!payment) return json({ received: true, matched: false });
  const result = await env.DB.prepare("UPDATE upi_payments SET bank_status='verified' WHERE order_id=? AND utr=? AND amount=? AND status='pending' AND bank_status='unverified'")
    .bind(payment.order_id,event.utr,event.amount).run();
  if (!result.meta?.changes) return json({ received: true, matched: false });
  await env.DB.batch([
    env.DB.prepare('UPDATE bank_transactions SET matched_order_id=? WHERE provider_transaction_id=?').bind(payment.order_id,event.transaction_id),
    env.DB.prepare("INSERT INTO payment_audit(order_id,actor,action,details,created_at) VALUES(?,?,?,?,?)").bind(payment.order_id,'BANK_WEBHOOK','BANK_VERIFIED',event.transaction_id,Math.floor(Date.now()/1000)),
  ]);
  return json({ received: true, matched: true, orderId: payment.order_id });
}
