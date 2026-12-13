import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { liveDealProvider } from './providers/liveDealProvider';
import { handleDealsSearch, parseDealsBody, parseDealsQuery, type DealsRouteResult } from './routes/deals';

/**
 * DealRadar backend. Secrets (TRAVELPAYOUTS_API_TOKEN, …) come from the
 * environment or server/.env and never reach the app bundle.
 *
 *   GET  /api/deals?origin=BUD&currency=HUF&travelers=2&budget=150000&duration=weekend
 *   POST /api/deals  (JSON DealSearchInput, as sent by older app versions)
 *   GET  /health
 */

const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 16 * 1024;
/** Lets browsers (Expo web) call the API; the native app doesn't need it. */
const ALLOWED_ORIGIN = process.env.CORS_ORIGIN?.trim() || '*';

function send(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new Error('Body too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function route(req: IncomingMessage): Promise<DealsRouteResult | null> {
  const url = new URL(req.url ?? '/', 'http://localhost');

  if (url.pathname === '/health' && req.method === 'GET') {
    return { status: 200, body: { ok: true, liveDeals: liveDealProvider.isConfigured } };
  }

  if (url.pathname === '/api/deals') {
    if (req.method === 'GET') return handleDealsSearch(parseDealsQuery(url.searchParams), liveDealProvider);
    if (req.method === 'POST') {
      let body: unknown;
      try {
        body = await readJsonBody(req);
      } catch {
        return { status: 400, body: { error: 'Invalid JSON body.' } };
      }
      return handleDealsSearch(parseDealsBody(body), liveDealProvider);
    }
    return { status: 405, body: { error: 'Method not allowed.' } };
  }

  return null;
}

const server = createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    send(res, 204, null);
    return;
  }
  route(req)
    .then((result) => {
      if (!result) send(res, 404, { error: 'Not found.' });
      // Clients and proxies may reuse a response for a few minutes; the server cache holds fares for an hour.
      else send(res, result.status, result.body, result.status === 200 ? { 'Cache-Control': 'public, max-age=300' } : {});
    })
    .catch((err: unknown) => {
      console.error('[server] Request failed:', err);
      send(res, 500, { error: 'Internal server error.' });
    });
});

server.listen(PORT, () => {
  const mode = liveDealProvider.isConfigured ? 'live Travelpayouts prices' : 'curated estimates (no TRAVELPAYOUTS_API_TOKEN)';
  console.log(`[server] DealRadar API on http://localhost:${PORT} — ${mode}`);
});
