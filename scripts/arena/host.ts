// Deliberately local. Start beside the app on the same computer.
import { createServer } from 'node:http';
import { Club } from '../../src/arena/room';
const club = new Club();
const started = Date.now();
let bytes = 0,
  requests = 0;
setInterval(() => club.sweep(Date.now()), 30000).unref();
createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (
    !origin ||
    !/^http:\/\/(localhost|127\.0\.0\.1):(3000|4102|4103)$/.test(origin) ||
    !['localhost:4190', '127.0.0.1:4190'].includes(req.headers.host ?? '')
  ) {
    res.writeHead(403).end();
    return;
  }
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST' || req.url !== '/race') {
    res.writeHead(400).end();
    return;
  }
  let body = '';
  try {
    for await (const part of req) {
      body += part;
      if (body.length > 8192) throw Error('Request too large');
    }
    const data = JSON.stringify(club.process(JSON.parse(body)));
    bytes += Buffer.byteLength(data) + Buffer.byteLength(body);
    requests++;
    res.end(data);
  } catch (e) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: e instanceof SyntaxError ? 'Invalid request' : (e as Error).message }));
  }
}).listen(4190, '127.0.0.1', () => console.log('Local race host · 127.0.0.1:4190'));
setInterval(
  () =>
    console.log(
      JSON.stringify({
        elapsed: Date.now() - started,
        requests,
        bytes,
        rooms: club.rooms.size,
        cpu: process.cpuUsage(),
        rss: process.memoryUsage().rss,
      })
    ),
  5000
).unref();
