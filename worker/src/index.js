import { handleStatus } from './routes/status.js';
import { createUPIOrder, submitUPIReference } from './routes/upi.js';
import { reviewUPIPayment } from './routes/admin.js';

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowedOrigins = (env.ALLOWED_ORIGIN || 'http://127.0.0.1:5173').split(',').map((value) => value.trim());
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
  if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  return headers;
}

function withHeaders(response, headers) {
  const merged = new Headers(response.headers);
  headers.forEach((value, key) => merged.set(key, value));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    let response;
    try {
      if (url.pathname === '/api/status' && request.method === 'GET') {
        response = await handleStatus(env);
      } else if (url.pathname === '/api/upi/orders' && request.method === 'POST') {
        response = await createUPIOrder(request, env);
      } else if (url.pathname === '/api/upi/references' && request.method === 'POST') {
        response = await submitUPIReference(request, env);
      } else if (url.pathname.startsWith('/api/admin/upi/payments/') && request.method === 'POST') {
        response = await reviewUPIPayment(request, env, url.pathname.split('/').at(-2));
      } else {
        response = Response.json({ error: 'Not found' }, { status: 404 });
      }
    } catch (error) {
      console.error('Request failed:', error);
      response = Response.json({ error: 'Internal server error' }, { status: 500 });
    }
    return withHeaders(response, cors);
  },
};
