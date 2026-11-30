import { analyzePayment } from '../ai/analyzePayment.js';
const json = (data, status = 200) => Response.json(data, { status });

export async function uploadEvidence(request, env, user) {
  if (!user?.id) return json({ error: 'Login required' }, 401);
  if (!env.EVIDENCE_BUCKET || !env.AI) return json({ error: 'Evidence storage or AI is not configured' }, 503);
  let form;
  try { form = await request.formData(); } catch { return json({ error: 'Invalid form data' }, 400); }
  const orderId = form.get('orderId');
  const utr = String(form.get('utr') || '').trim();
  const file = form.get('screenshot');
  if (typeof orderId !== 'string' || !/^[a-f0-9-]{36}$/i.test(orderId) || !/^[A-Za-z0-9]{8,30}$/.test(utr) || !(file instanceof File) || file.size < 1 || file.size > 3 * 1024 * 1024) return json({ error: 'Invalid order, UTR, or screenshot' }, 400);
  if (!['image/png', 'image/jpeg'].includes(file.type)) return json({ error: 'Only PNG and JPEG are supported' }, 400);
  const payment = await env.DB.prepare("SELECT * FROM upi_payments WHERE order_id=? AND discord_user_id=? AND status='pending' AND utr IS NULL").bind(orderId, user.id).first();
  if (!payment) return json({ error: 'Pending order not found' }, 404);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const png = file.type === 'image/png' && bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v);
  const jpg = file.type === 'image/jpeg' && bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!png && !jpg) return json({ error: 'Image signature mismatch' }, 400);
  if (await env.DB.prepare('SELECT order_id FROM upi_payments WHERE utr=?').bind(utr).first()) return json({ error: 'UTR already submitted' }, 409);

  const key = `evidence/${crypto.randomUUID()}.${png ? 'png' : 'jpg'}`;
  await env.EVIDENCE_BUCKET.put(key, bytes, { httpMetadata: { contentType: file.type } });
  let ai;
  try { ai = await analyzePayment(env, payment, bytes, file.type); }
  catch (error) {
    console.error('AI analysis unavailable', error);
    ai = { extractedAmount: null, extractedUtr: null, claimedSuccess: false, riskLevel: 'medium', findings: ['AI unavailable; manual review required'] };
  }
  const amountMatch = ai.extractedAmount === payment.amount;
  const utrMatch = ai.extractedUtr !== null && ai.extractedUtr.toUpperCase() === utr.toUpperCase();
  const risk = !amountMatch || !utrMatch ? 'high' : ai.riskLevel;
  const now = Math.floor(Date.now() / 1000);
  try {
    const updated = await env.DB.prepare(`UPDATE upi_payments SET utr=?,evidence_key=?,ai_status=?,admin_status='pending'
      WHERE order_id=? AND discord_user_id=? AND status='pending' AND utr IS NULL`)
      .bind(utr, key, ai.extractedAmount === null || ai.extractedUtr === null ? 'manual_review' : 'review_required', orderId, user.id).run();
    if (!updated.meta?.changes) { await env.EVIDENCE_BUCKET.delete(key); return json({ error: 'Order already received evidence' }, 409); }
    await env.DB.batch([
      env.DB.prepare('INSERT INTO payment_evidence(order_id,r2_key,content_type,uploaded_at) VALUES(?,?,?,?)').bind(orderId, key, file.type, now),
      env.DB.prepare(`INSERT INTO ai_payment_checks(order_id,extracted_amount,extracted_utr,claimed_success,risk_level,findings,model_name,checked_at) VALUES(?,?,?,?,?,?,?,?)`)
        .bind(orderId, ai.extractedAmount, ai.extractedUtr, ai.claimedSuccess ? 1 : 0, risk, JSON.stringify(ai.findings), env.PAYMENT_VISION_MODEL || 'unconfigured', now),
      env.DB.prepare("INSERT INTO payment_audit(order_id,actor,action,details,created_at) VALUES(?,?,?,?,?)")
        .bind(orderId, user.id, 'EVIDENCE_SUBMITTED', JSON.stringify({ aiStatus: ai.extractedAmount === null || ai.extractedUtr === null ? 'manual_review' : 'review_required' }), now),
    ]);
  } catch (error) {
    await env.EVIDENCE_BUCKET.delete(key);
    console.error('Evidence persistence failed', error);
    return json({ error: 'Could not save evidence' }, 500);
  }
  return json({ success: true, status: 'awaiting_bank_and_admin_review', ai: { amountMatch, utrMatch, risk } }, 201);
}
