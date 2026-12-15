import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { validShare, lookup } from './src/resolve.mjs';

const source = readFileSync(new URL('./public/index.html', import.meta.url), 'utf8');
const marker = '<meta name="map-resolver" content="">';
if (!source.includes(marker)) throw new Error('Falta el marcador del servicio en public/index.html.');
const html = Buffer.from(source.replace(marker, '<meta name="map-resolver" content="./resolve">'));
const compressed = gzipSync(html, {level: 6});
const hash = value => createHash('sha256').update(value).digest();
const etag = 'W/"' + hash(html).toString('hex').slice(0, 24) + '"';

function json(res, status, value) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(value));
}

export function createMapServer({
  user = process.env.MAP_USER || '',
  password = process.env.MAP_PASSWORD || '',
  requestGoogle = fetch
} = {}) {
  if (Boolean(user) !== Boolean(password) || user.includes(':')) {
    throw new Error('Configurá MAP_USER y MAP_PASSWORD juntos. Usá un usuario sin dos puntos.');
  }
  const expected = user ? hash('Basic ' + Buffer.from(user + ':' + password).toString('base64')) : null;
  const pending = new Map();
  return http.createServer({requestTimeout:15000, headersTimeout:10000}, async (req, res) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const path = req.url.split('?')[0];
    const read = req.method === 'GET' || req.method === 'HEAD';
    if (read && path === '/healthz') return json(res, 200, {ok:true});
    if (expected && !timingSafeEqual(expected, hash(req.headers.authorization || ''))) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Envios Managua", charset="UTF-8"');
      return json(res, 401, {error:'Acceso restringido'});
    }
    if (read && (path === '/' || path === '/index.html')) {
      const zip = (req.headers['accept-encoding'] || '').split(',').some(part => {
        const [name,quality] = part.trim().split(';');
        return name.trim().toLowerCase() === 'gzip' && !/^\s*q=0(?:\.0*)?\s*$/.test(quality || '');
      });
      res.setHeader('Cache-Control','private, no-cache');
      res.setHeader('ETag', etag);
      res.setHeader('Vary', 'Accept-Encoding');
      if (req.headers['if-none-match'] === etag) { res.writeHead(304); res.end(); return; }
      const payload = zip ? compressed : html;
      if (zip) res.setHeader('Content-Encoding', 'gzip');
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Content-Length':payload.length});
      res.end(req.method === 'HEAD' ? undefined : payload);
      return;
    }
    if (path !== '/resolve') return json(res,404,{error:'missing'});
    if (req.method !== 'POST') return json(res,405,{error:'method'});
    if (!/^(?:application\/json|text\/plain)(?:\s*;|$)/i.test(req.headers['content-type']||'')) return json(res,415,{error:'invalid'});
    if (Number(req.headers['content-length']) > 512) return json(res,413,{error:'invalid'});
    let message;
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 512) return json(res,413,{error:'invalid'});
        chunks.push(chunk);
      }
      message = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch { return json(res,400,{error:'invalid'}); }
    const share = validShare(message);
    if (!share) return json(res,400,{error:'invalid'});
    const key = share.kind + '/' + share.code;
    try {
      if (!pending.has(key)) {
        if (pending.size >= 25) return json(res,503,{error:'busy'});
        pending.set(key, lookup(share, requestGoogle).finally(() => pending.delete(key)));
      }
      const found = await pending.get(key);
      return json(res,200,found || {error:'missing'});
    } catch { return json(res,502,{error:'missing'}); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT inválido.');
  const server = createMapServer();
  server.listen(port, '0.0.0.0', () => console.log('Mapa de envíos activo en el puerto ' + port + '.'));
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => server.close());
}
