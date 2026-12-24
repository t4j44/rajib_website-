// Runs one shop on any Node host: SHOP=tec-plus DATABASE_URL=... node server/index.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createApp } from './app.mjs';
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
export function serve(shop, port, url, host) {
  const app = createApp(shop, url);
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), ext = path.extname(u.pathname);
    if (TYPES[ext] && ['GET', 'HEAD'].includes(req.method)) {
      let p; try { p = decodeURIComponent(u.pathname); } catch { p = '/'; }
      for (const d of app.dirs) {
        const f = path.join(d, p); if (!f.startsWith(d + path.sep)) continue;
        try { const b = await fs.readFile(f); res.writeHead(200, { 'content-type': TYPES[ext], 'x-content-type-options': 'nosniff', 'cache-control': u.search || ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=86400' }); return res.end(b); } catch { /* next */ }
      }
    }
    app.handler(req, res);
  });
  return new Promise(ok => server.listen(port, host, () => ok({ server, ...app, port: server.address().port, stop: async () => { server.closeAllConnections(); server.close(); await app.db.sql.end({ timeout: 2 }); } })));
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1])) && process.argv[1].includes('server')) {
  const a = await serve(process.env.SHOP, process.env.PORT || 3000); console.log(`${process.env.SHOP} on port ${a.port}`);
  process.on('SIGTERM', () => a.stop().then(() => process.exit()));
}
