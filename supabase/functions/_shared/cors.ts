// Browser callers use bearer tokens. Native and server callers may omit Origin.
export function withGameCors(
  handle: (request: Request) => Promise<Response>,
  additionalOrigins = '',
): (request: Request) => Promise<Response> {
  const allowed = new Set(['https://repbound.vercel.app', ...additionalOrigins.split(',').map(s => s.trim()).filter(Boolean)]);
  return async (request) => {
    const origin = request.headers.get('Origin');
    const headers = new Headers({ Vary: 'Origin' });
    if (origin && !allowed.has(origin)) return new Response(null, { status: 403, headers });
    if (origin) headers.set('Access-Control-Allow-Origin', origin);
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info, x-retry-count, traceparent, tracestate, baggage');
      return new Response(null, { status: 204, headers });
    }
    const response = await handle(request);
    if (origin) response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.append('Vary', 'Origin');
    return response;
  };
}
