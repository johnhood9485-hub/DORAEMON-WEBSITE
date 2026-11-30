const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function post(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export function createUPIOrder(planId, guildId) {
  return post('/api/upi/orders', { planId, guildId });
}

export function submitUPIReference(orderId, utr) {
  return post('/api/upi/references', { orderId, utr });
}
