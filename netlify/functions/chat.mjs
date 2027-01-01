export default async (req) => {
  const fail = (status, msg) => new Response(msg, { status });
  if (req.method !== 'POST') return fail(405, 'POST only');
  const pass = process.env.NOVA_PASSWORD;
  if (!pass) return fail(500, 'Set NOVA_PASSWORD in Netlify, then redeploy.');
  if (req.headers.get('x-nova-pass') !== encodeURIComponent(pass)) return fail(401, 'Wrong password.');
  const key = process.env.ANTHROPIC_API_KEY, base = process.env.ANTHROPIC_BASE_URL;
  if (!key || !base) return fail(500, 'Netlify AI Gateway is not active. Check AI features and redeploy.');
  const raw = await req.text();
  if (raw.length > 120000) return fail(413, 'Message too long. Start a new chat.');
  let messages;
  try { messages = JSON.parse(raw).messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content) })); }
  catch { return fail(400, 'Bad request'); }
  const res = await fetch(base + '/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 6000, stream: true, messages })
  });
  if (!res.ok) return fail(502, 'AI error ' + res.status + ': ' + (await res.text()).slice(0, 300));
  return new Response(res.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
};
export const config = { path: '/api/chat', rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
