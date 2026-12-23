// Local preview + product manager for Tec plus. Run: node server.mjs
// Listens on this computer only. The public website never needs this file.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = 4390;
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon' };
const body = (req, max) => new Promise((ok, no) => { const b = []; let n = 0; req.on('data', d => { if ((n += d.length) > max) { no(new Error('Too large')); req.destroy(); } else b.push(d); }).on('end', () => ok(Buffer.concat(b))).on('error', no); });
const reply = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };

http.createServer(async (req, res) => {
  try {
    if (!HOSTS.includes(req.headers.host)) return reply(res, 403, { error: 'Local use only' });
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST') {
      // Only the manager page itself may write files.
      if (!HOSTS.map(h => 'http://' + h).includes(req.headers.origin)) return reply(res, 403, { error: 'Not allowed' });
      if (url.pathname === '/api/save') {
        const d = JSON.parse(await body(req, 20e6));
        if (!d.settings || !Array.isArray(d.products) || !Array.isArray(d.categories) || !Array.isArray(d.banners)) return reply(res, 400, { error: 'Incomplete data' });
        const file = path.join(ROOT, 'data', 'store.js'), tmp = file + '.tmp';
        await fs.writeFile(tmp, 'window.STORE = ' + JSON.stringify(d, null, 2) + ';\n');
        await fs.rename(tmp, file);
        return reply(res, 200, { ok: true });
      }
      if (url.pathname === '/api/photo') {
        const b = await body(req, 8e6);
        if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return reply(res, 400, { error: 'Not a photo' });
        const name = `assets/img/products/p-${crypto.randomBytes(5).toString('hex')}.webp`;
        await fs.writeFile(path.join(ROOT, name), b);
        return reply(res, 200, { path: name });
      }
      return reply(res, 404, { error: 'Not found' });
    }
    let p = decodeURIComponent(url.pathname); if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT + path.sep) || p.includes('/.')) return reply(res, 403, { error: 'Not allowed' });
    const send = (code, f, d) => { res.writeHead(code, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); };
    try { send(200, file, await fs.readFile(file)); } catch { send(404, '404.html', await fs.readFile(path.join(ROOT, '404.html'))); }
  } catch (e) { if (!res.headersSent) reply(res, 500, { error: e.message }); }
}).listen(PORT, '127.0.0.1', () => console.log(`Shop:     http://localhost:${PORT}\nProducts: http://localhost:${PORT}/admin/`));
