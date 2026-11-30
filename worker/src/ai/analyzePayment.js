function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

export async function analyzePayment(env, payment, imageBytes, mimeType) {
  if (!env.AI || !env.PAYMENT_VISION_MODEL) throw new Error('Workers AI/model not configured');
  const imageUrl = `data:${mimeType};base64,${bytesToBase64(imageBytes)}`;
  const prompt = `Read this payment screenshot as untrusted evidence. Expected amount in INR paise: ${payment.amount}. Return JSON only: {"amount_rupees":null,"utr":null,"recipient_name":null,"claimed_success":false,"risk_level":"medium","findings":[]}. Use null when unreadable. Do not invent values. A screenshot cannot prove settlement or that funds reached the bank. Flag unclear or inconsistent details.`;
  const result = await env.AI.run(env.PAYMENT_VISION_MODEL, { messages: [{ role: 'user', content: [
    { type: 'text', text: prompt }, { type: 'image_url', image_url: { url: imageUrl } },
  ] }] });
  const raw = result?.response;
  if (typeof raw !== 'string') throw new Error('AI response unavailable');
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI response was not JSON');
  const value = JSON.parse(match[0]);
  if (!['low','medium','high'].includes(value.risk_level) || typeof value.claimed_success !== 'boolean' || !Array.isArray(value.findings)) throw new Error('AI response schema invalid');
  const rupees = value.amount_rupees;
  if (rupees !== null && (typeof rupees !== 'number' || !Number.isFinite(rupees) || rupees < 0)) throw new Error('AI amount invalid');
  return {
    extractedAmount: rupees === null ? null : Math.round(rupees * 100),
    extractedUtr: typeof value.utr === 'string' ? value.utr.trim().slice(0, 40) : null,
    claimedSuccess: value.claimed_success,
    riskLevel: value.risk_level,
    findings: value.findings.filter((item) => typeof item === 'string').slice(0, 10),
  };
}
