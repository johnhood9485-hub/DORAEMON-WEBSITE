import { handleStatus } from './routes/status.js';
const json = (data, status = 200) => Response.json(data, { status });
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/api/status') return handleStatus(env);
    if (request.method === 'POST' && url.pathname === '/api/heartbeat') {
      const { handleHeartbeat } = await import('./routes/heartbeat.js');
      return handleHeartbeat(request, env);
    }
    return json({ error: 'Legacy payment route disabled. Use /api/upi/evidence.' }, 410);
  },
};
