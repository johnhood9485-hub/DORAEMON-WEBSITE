import { getDiscordUser, requireAdmin } from './auth.js';
import { handleStatus } from './routes/status.js';
import { handleHeartbeat } from './routes/heartbeat.js';
import { uploadEvidence } from './routes/payments.js';
import { bankWebhook } from './routes/bank.js';
import { adminPaymentRoutes } from './routes/admin.js';

const json = (data, status = 200) => Response.json(data, { status });

function cors(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = env.FRONTEND_ORIGIN;
  if (origin && origin !== allowed) return { error: json({ error: 'Origin not allowed' }, 403) };
  const headers = new Headers({ Vary: 'Origin', 'Cache-Control': 'no-store' });
  if (origin && origin === allowed) {
    headers.set('Access-Control-Allow-Origin', allowed);
    headers.set('Access-Control-Allow-Credentials', 'true');
    headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  return { headers };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsResult = cors(request, env);
    if (corsResult.error) return corsResult.error;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsResult.headers });
    let response;
    try {
      if (url.pathname === '/api/status' && request.method === 'GET') response = await handleStatus(env);
      else if (url.pathname === '/api/heartbeat' && request.method === 'POST') response = await handleHeartbeat(request, env);
      else if (url.pathname === '/api/bank/webhook' && request.method === 'POST') response = await bankWebhook(request, env);
      else if (url.pathname === '/api/upi/evidence' && request.method === 'POST') {
        let user;
        try { user = await getDiscordUser(request, env); } catch { user = null; }
        response = await uploadEvidence(request, env, user);
      } else if (url.pathname.startsWith('/api/admin/payments')) {
        response = await adminPaymentRoutes(request, env, url.pathname, requireAdmin);
      } else response = json({ error: 'Not found' }, 404);
    } catch (error) {
      console.error('DORAEMON API error', error);
      response = json({ error: 'Internal server error' }, 500);
    }
    const headers = new Headers(response.headers);
    corsResult.headers.forEach((value, key) => headers.set(key, value));
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
