import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { connect, hashPass, checkPass } from './db.mjs';
import { Oops, placeOrder, setStatus, track, cleanPhone, priceOf, flashLive } from './orders.mjs';
import { page } from './render.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sha = v => createHash('sha256').update(v).digest('hex');
const SECURE = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=31536000'
};

export function createApp(shop, url) {
  const db = connect(shop, url), { sql, t } = db, dummy = hashPass('unused password');
  const dirs = [path.join(ROOT, 'sites', shop, 'public'), path.join(ROOT, 'shared')];
  const ver = sha(dirs.flatMap(d => fs.readdirSync(d).filter(f => /\.(js|css)$/.test(f)).map(f => fs.readFileSync(path.join(d, f)))).join('')).slice(0, 10);
  let memo = null;

  async function store() {
    if (memo && memo.till > Date.now()) return memo.data;
    const [[{ data: s }], categories, rows] = await Promise.all([sql`select data from ${t('settings')}`, sql`select id, name, tint, image from ${t('categories')} order by sort, name`, sql`select * from ${t('products')} where active order by sort desc`]);
    const by = new Map(rows.map(r => [r.id, r])), left = r => r.stock ?? 999;
    const products = rows.filter(r => r.items.every(i => by.has(i))).map(r => {
      const price = priceOf(r, s), n = r.items.length ? Math.min(...r.items.map(i => left(by.get(i)))) : left(r);
      return { id: r.id, name: r.name, category: r.category || '', price, was: Math.max(r.was, price < r.price ? r.price : 0), images: r.images, text: r.text, features: r.features, specs: r.specs, options: r.options, items: r.items, stock: n > 0, left: n <= 5 ? n : null, featured: r.featured, isNew: r.is_new, flash: r.flash_price != null && flashLive(s), cutout: r.cutout, sample: r.sample };
    });
    const data = { settings: s, categories, products };
    memo = { data, till: Date.now() + 5000 };
    return data;
  }

  async function limit(req, what, max, minutes) {
    const slot = Math.floor(Date.now() / (minutes * 60000)), key = `${what}:${sha(ip(req)).slice(0, 24)}`;
    const [h] = await sql`insert into ${t('hits')} (key, slot) values (${key}, ${slot}) on conflict (key, slot) do update set n = ${t('hits')}.n + 1 returning n`;
    if (h.n > max) throw new Oops(429, 'Too many tries. Please wait a few minutes.');
  }
  const ip = req => (process.env.VERCEL || process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').at(process.env.VERCEL ? 0 : -1).trim() : '') || req.socket?.remoteAddress || '';
  const https = req => Boolean(process.env.VERCEL) || req.headers['x-forwarded-proto'] === 'https';
  const cookie = req => /(?:^|; )sid=([\w-]{43})/.exec(req.headers.cookie || '')?.[1];
  async function admin(req) {
    const c = cookie(req), [a] = c ? await sql`select a.id, a.email from ${t('sessions')} s join ${t('admins')} a on a.id = s.admin_id where s.hash = ${sha(c)} and s.expires > now()` : [];
    if (!a) throw new Oops(401, 'Please sign in.');
    return a;
  }
  const body = async (req, max) => {
    if (Buffer.isBuffer(req.body)) return req.body;
    const b = []; let n = 0;
    for await (const d of req) { if ((n += d.length) > max) throw new Oops(413, 'That is too large.'); b.push(d); }
    return Buffer.concat(b);
  };
  const json = async (req, max = 100e3) => { if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Oops(415, 'Send JSON'); try { const v = JSON.parse(await body(req, max)); if (!v || typeof v !== 'object') throw 0; return v; } catch (e) { throw e instanceof Oops ? e : new Oops(400, 'Bad request'); } };

  const S = (v, n = 200) => String(v ?? '').trim().slice(0, n), I = v => { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 1e8) throw new Oops(400, 'Check the numbers.'); return n; };
  const list = (v, n, len = 200) => (Array.isArray(v) ? v : []).map(x => S(x, len)).filter(Boolean).slice(0, n);
  const slug = v => S(v, 80).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
  const imgPath = v => /^\/(photo|img)\/[\w./-]+$/.test(v) && !v.includes('..');
  const freeId = async (table, name) => { const b = slug(name); let id = b; for (let i = 2; (await sql`select 1 from ${t(table)} where id = ${id}`).length; i++) id = `${b}-${i}`; return id; };

  const pub = {
    'POST /api/orders': async req => {
      const b = await json(req); await limit(req, 'order', 12, 60);
      if (b.website) throw new Oops(400, 'Please try again.');
      const o = await placeOrder(db, b); memo = null;
      if (!o.repeat) await notify(o);
      return o;
    },
    'POST /api/track': async req => { const b = await json(req); await limit(req, 'track', 20, 15); return track(db, b.no, b.last4); },
    'POST /api/messages': async req => {
      const b = await json(req); await limit(req, 'msg', 5, 60);
      const phone = cleanPhone(b.phone), name = S(b.name, 80), text = S(b.body, 2000);
      if (b.website || !name || !text) throw new Oops(400, 'Fill in your name and message.');
      if (!phone) throw new Oops(400, 'Enter an 11-digit mobile number starting with 01.');
      await sql`insert into ${t('messages')} (name, phone, body) values (${name}, ${phone}, ${text})`; return { ok: true };
    },
    'POST /api/login': async (req, res) => {
      const b = await json(req); await limit(req, 'login', 10, 15);
      const [a] = await sql`select id, pass from ${t('admins')} where email = ${S(b.email).toLowerCase()}`;
      if (!checkPass(String(b.password ?? '').slice(0, 200), a?.pass || dummy) || !a) throw new Oops(401, 'Wrong email or password.');
      const token = randomBytes(32).toString('base64url');
      await sql`delete from ${t('sessions')} where expires < now()`; await sql`delete from ${t('hits')} where slot < ${Math.floor(Date.now() / 3600000) - 48}`.catch(() => {});
      await sql`insert into ${t('sessions')} (hash, admin_id, expires) values (${sha(token)}, ${a.id}, now() + interval '14 days')`;
      res.setHeader('set-cookie', `sid=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=1209600${https(req) ? '; Secure' : ''}`);
      return { ok: true };
    }
  };

  const adm = {
    'POST /api/admin/logout': async (req, res) => { await sql`delete from ${t('sessions')} where hash = ${sha(cookie(req))}`; res.setHeader('set-cookie', 'sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); return { ok: true }; },
    'POST /api/admin/password': async (req, res, a) => {
      const b = await json(req); await limit(req, 'login', 10, 15);
      const [x] = await sql`select pass from ${t('admins')} where id = ${a.id}`;
      if (!checkPass(String(b.old ?? '').slice(0, 200), x.pass)) throw new Oops(400, 'The current password is wrong.');
      if (String(b.next ?? '').length < 10) throw new Oops(400, 'Use at least 10 characters.');
      await sql`update ${t('admins')} set pass = ${hashPass(String(b.next).slice(0, 200))} where id = ${a.id}`;
      await sql`delete from ${t('sessions')} where admin_id = ${a.id} and hash <> ${sha(cookie(req))}`; return { ok: true };
    },
    'GET /api/admin/all': async (req, res, a) => {
      const [[{ data }], categories, products, messages, [n]] = await Promise.all([sql`select data from ${t('settings')}`, sql`select * from ${t('categories')} order by sort, name`, sql`select * from ${t('products')} order by sort desc`, sql`select * from ${t('messages')} order by done, id desc limit 200`,
        sql`select count(*) filter (where status = 'new')::int as fresh, count(*) filter (where created_at > now() - interval '30 days' and status not in ('cancelled','returned'))::int as month, coalesce(sum(total) filter (where created_at > now() - interval '30 days' and status = 'delivered'), 0)::int as earned from ${t('orders')}`]);
      return { email: a.email, settings: data, categories, products, messages, stats: n };
    },
    'GET /api/admin/orders': async (req, res, a, url) => {
      const st = url.searchParams.get('status') || '', q = S(url.searchParams.get('q'), 60).replace(/[%_\\]/g, ''), off = Math.max(0, parseInt(url.searchParams.get('from')) || 0);
      const rows = await sql`select * from ${t('orders')} where (${st} = '' or status = ${st}) and (${q} = '' or no = ${q} or phone like ${'%' + q + '%'} or name ilike ${'%' + q + '%'}) order by id desc limit 31 offset ${off}`;
      const items = rows.length ? await sql`select order_id, name, opt, qty, price from ${t('order_items')} where order_id in ${sql(rows.map(r => r.id))} order by id` : [];
      return { orders: rows.slice(0, 30).map(({ key, ...r }) => ({ ...r, items: items.filter(i => i.order_id === r.id) })), more: rows.length > 30 };
    },
    'GET /api/admin/orders.csv': async (req, res) => {
      const rows = await sql`select o.no, o.created_at, o.status, o.name, o.phone, o.address, o.area, o.note, o.subtotal, o.delivery, o.total, (select string_agg(i.qty || ' x ' || i.name || case when i.opt = '' then '' else ' (' || i.opt || ')' end, '; ' order by i.id) from ${t('order_items')} i where i.order_id = o.id) as items from ${t('orders')} o order by o.id desc limit 10000`;
      const cell = v => { let x = v instanceof Date ? v.toISOString() : String(v ?? ''); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return `"${x.replaceAll('"', '""')}"`; };
      res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', 'attachment; filename="orders.csv"');
      return '\ufeff' + [['Order', 'Date', 'Status', 'Name', 'Phone', 'Address', 'Area', 'Note', 'Items total', 'Delivery', 'Total', 'Items'].join(','), ...rows.map(r => Object.values(r).map(cell).join(','))].join('\r\n');
    },
    'POST /api/admin/order': async req => {
      const b = await json(req), id = I(b.id);
      if (b.status !== undefined) { if (!['new', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'].includes(b.status)) throw new Oops(400, 'Unknown status'); await setStatus(db, id, b.status); memo = null; }
      if (b.admin_note !== undefined) await sql`update ${t('orders')} set admin_note = ${S(b.admin_note, 1000)} where id = ${id}`;
      return { ok: true };
    },
    'POST /api/admin/message': async req => { const b = await json(req); await sql`update ${t('messages')} set done = ${!!b.done} where id = ${I(b.id)}`; return { ok: true }; },
    'POST /api/admin/product': async req => {
      const b = await json(req), name = S(b.name, 160), items = [...new Set(list(b.items, 20))];
      if (!name) throw new Oops(400, 'Enter a name.');
      const price = I(b.price), id = b.id ? S(b.id) : await freeId('products', name);
      if (!price) throw new Oops(400, 'Enter a price.');
      const flash = b.flash_price === '' || b.flash_price == null ? null : I(b.flash_price);
      if (flash != null && (flash >= price || !flash)) throw new Oops(400, 'The flash price must be lower than the normal price.');
      if (items.length) { const ok = await sql`select id from ${t('products')} where id in ${sql(items)} and jsonb_array_length(items) = 0`; if (ok.length !== items.length || items.length < 2) throw new Oops(400, 'Choose at least two products.'); }
      const cat = items.length ? null : S(b.category); if (cat !== null && !(await sql`select 1 from ${t('categories')} where id = ${cat}`).length) throw new Oops(400, 'Choose a category.');
      const images = list(b.images, 8).filter(imgPath), specs = Object.fromEntries((Array.isArray(b.specs) ? b.specs : []).slice(0, 40).map(([k, v]) => [S(k, 80), S(v, 300)]).filter(([k]) => k));
      const v = [name, cat, price, I(b.was || 0), flash, sql.json(images), S(b.text, 3000), sql.json(list(b.features, 20)), sql.json(specs), sql.json([...new Set(list(b.options, 20, 60))]), sql.json(items), items.length || b.stock === '' || b.stock == null ? null : I(b.stock), b.active !== false, I(b.featured || 0), !!b.is_new, images.length > 0 && images.every(i => i.startsWith('/img/'))];
      if (b.id) { const r = await sql`update ${t('products')} set (name,category,price,was,flash_price,images,text,features,specs,options,items,stock,active,featured,is_new,cutout,sample) = (${v[0]},${v[1]},${v[2]},${v[3]},${v[4]},${v[5]},${v[6]},${v[7]},${v[8]},${v[9]},${v[10]},${v[11]},${v[12]},${v[13]},${v[14]},${v[15]},false) where id = ${id}`; if (!r.count) throw new Oops(404, 'Product not found'); }
      else await sql`insert into ${t('products')} (id,name,category,price,was,flash_price,images,text,features,specs,options,items,stock,active,featured,is_new,cutout) values (${id},${v[0]},${v[1]},${v[2]},${v[3]},${v[4]},${v[5]},${v[6]},${v[7]},${v[8]},${v[9]},${v[10]},${v[11]},${v[12]},${v[13]},${v[14]},${v[15]})`;
      memo = null; return { id };
    },
    'POST /api/admin/product/delete': async req => {
      const { id } = await json(req), used = await sql`select name from ${t('products')} where items ? ${S(id)}`;
      if (used.length) throw new Oops(409, `First remove it from: ${used.map(u => u.name).join(', ')}`);
      await sql`delete from ${t('products')} where id = ${S(id)}`; memo = null; return { ok: true };
    },
    'POST /api/admin/samples/delete': async () => {
      const used = await sql`select c.name from ${t('products')} c where not c.sample and exists (select 1 from ${t('products')} p where p.sample and c.items ? p.id)`;
      if (used.length) throw new Oops(409, `These combos still use samples: ${used.map(u => u.name).join(', ')}`);
      await sql`delete from ${t('products')} where sample`; memo = null; return { ok: true };
    },
    'POST /api/admin/categories': async req => {
      const { categories: c } = await json(req); if (!Array.isArray(c) || c.length > 60) throw new Oops(400, 'Bad request');
      const rows = [];
      for (const [sort, x] of c.entries()) { const name = S(x.name, 60); if (!name) throw new Oops(400, 'Enter a name.'); let id = x.id ? slug(x.id) : slug(name); while (rows.some(r => r.id === id)) id += '-2'; rows.push({ id, name, tint: /^#[0-9a-f]{6}$/i.test(x.tint) ? x.tint : '#e6ebf5', image: imgPath(x.image || '') ? x.image : '', sort }); }
      const ids = rows.map(r => r.id), busy = await sql`select distinct category from ${t('products')} where category is not null ${ids.length ? sql`and category not in ${sql(ids)}` : sql``}`;
      if (busy.length) throw new Oops(409, 'Move or delete its products first.');
      await sql.begin(async q => { await q`delete from ${t('categories')} where ${ids.length ? q`id not in ${q(ids)}` : q`true`}`; for (const r of rows) await q`insert into ${t('categories')} ${q(r)} on conflict (id) do update set name = excluded.name, tint = excluded.tint, image = excluded.image, sort = excluded.sort`; });
      memo = null; return { ok: true };
    },
    'POST /api/admin/settings': async req => {
      const b = await json(req), [{ data: old }] = await sql`select data from ${t('settings')}`, n = { ...old };
      for (const k of ['tagline', 'address', 'email']) if (k in b) n[k] = S(b[k], 300);
      for (const k of ['phone', 'whatsapp']) if (k in b) { n[k] = S(b[k], 30).replace(/[^\d+ -]/g, ''); }
      if (n.whatsapp) { n.whatsapp = n.whatsapp.replace(/\D/g, ''); if (/^01\d{9}$/.test(n.whatsapp)) n.whatsapp = '88' + n.whatsapp; if (n.whatsapp.length < 11) throw new Oops(400, 'Check the WhatsApp number.'); }
      for (const k of ['facebook', 'instagram', 'youtube']) if (k in b) { n[k] = S(b[k], 300); if (n[k] && !/^https:\/\//.test(n[k])) throw new Oops(400, 'Social links must start with https://'); }
      for (const k of ['deliveryInside', 'deliveryOutside', 'freeDeliveryOver']) if (k in b) n[k] = I(b[k]);
      if ('flashEnds' in b) { const d = b.flashEnds ? new Date(b.flashEnds) : null; if (d && isNaN(d)) throw new Oops(400, 'Check the flash sale date.'); n.flashEnds = d ? d.toISOString() : ''; }
      if (b.pages) n.pages = Object.fromEntries(['about', 'delivery', 'returns', 'privacy', 'terms'].map(k => [k, S(b.pages[k], 8000)]));
      if (Array.isArray(b.banners)) n.banners = b.banners.slice(0, 6).map(x => ({ title: S(x.title, 80), text: S(x.text, 160), button: S(x.button, 40), link: /^\/[^/\\]/.test(x.link) ? S(x.link) : '/shop', image: imgPath(x.image || '') ? x.image : '', bg: /^#[0-9a-f]{6}$/i.test(x.bg) ? x.bg : old.banners[0].bg }));
      if ('open' in b) {
        if (b.open) { if (!n.phone && !n.whatsapp) throw new Oops(400, 'Add a phone or WhatsApp number first.'); if ((await sql`select 1 from ${t('products')} where sample limit 1`).length) throw new Oops(400, 'Remove the sample products first.'); if (!(await sql`select 1 from ${t('products')} where active limit 1`).length) throw new Oops(400, 'Add at least one product first.'); }
        n.open = !!b.open;
      }
      if (n.open && !n.phone && !n.whatsapp) throw new Oops(400, 'An open shop needs a phone or WhatsApp number.');
      await sql`update ${t('settings')} set data = ${sql.json(n)}`; memo = null; return n;
    },
    'POST /api/admin/photo': async req => {
      const b = await body(req, 3e6); if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') throw new Oops(400, 'That is not a photo.');
      const id = sha(b).slice(0, 24); await sql`insert into ${t('photos')} (id, data) values (${id}, ${b}) on conflict do nothing`; return { path: `/photo/${id}` };
    }
  };

  // Optional phone alert for the owner. Sends no customer details.
  async function notify(o) {
    const { TELEGRAM_BOT_TOKEN: k, TELEGRAM_CHAT_ID: chat } = process.env; if (!k || !chat) return;
    try { await fetch(`https://api.telegram.org/bot${k}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: `New order ${o.no}, total ${o.total} taka. Open the admin page to see it.` }), signal: AbortSignal.timeout(2500) }); } catch { console.error('Telegram alert failed'); }
  }

  async function handler(req, res) {
    for (const k in SECURE) res.setHeader(k, SECURE[k]);
    const url = new URL(req.url, 'http://x'), send = (code, type, data, cache = 'no-store') => { res.statusCode = code; if (!res.getHeader('content-type')) res.setHeader('content-type', type); res.setHeader('cache-control', cache); res.end(req.method === 'HEAD' ? undefined : data); };
    try {
      if (url.pathname.startsWith('/api/')) {
        const k = `${req.method} ${url.pathname}`, isAdmin = url.pathname.startsWith('/api/admin/');
        if (req.method === 'POST') { let o; try { o = new URL(req.headers.origin).host; } catch { /* none */ } if (o !== (req.headers['x-forwarded-host'] || req.headers.host)) throw new Oops(403, 'Not allowed'); }
        const who = isAdmin ? await admin(req) : null, fn = (isAdmin ? adm : pub)[k];
        if (k === 'GET /api/health') { await sql`select 1`; return send(200, 'application/json', '{"ok":true}'); }
        if (!fn) throw new Oops(404, 'Not found');
        const out = await fn(req, res, who, url);
        return send(200, 'application/json; charset=utf-8', typeof out === 'string' ? out : JSON.stringify(out));
      }
      if (!['GET', 'HEAD'].includes(req.method)) throw new Oops(405, 'Not allowed');
      const ph = /^\/photo\/([0-9a-f]{24})$/.exec(url.pathname);
      if (ph) { const [p] = await sql`select data from ${t('photos')} where id = ${ph[1]}`; return p ? send(200, 'image/webp', p.data, 'public, max-age=31536000, s-maxage=31536000, immutable') : send(404, 'text/plain', 'Not found'); }
      const origin = `${https(req) ? 'https' : 'http'}://${req.headers['x-forwarded-host'] || req.headers.host}`;
      const r = page(url.pathname, { shop, store: await store(), ver, origin: process.env.SITE_URL || origin });
      return send(r.code, r.type || 'text/html; charset=utf-8', r.body, r.private ? 'no-store' : 'public, max-age=0, s-maxage=10');
    } catch (e) {
      const known = e instanceof Oops; if (!known) console.error(e);
      if (res.headersSent) return res.destroy();
      const msg = known ? e.message : 'Something went wrong on our side. Please try again.';
      url.pathname.startsWith('/api/') ? send(known ? e.code : 500, 'application/json; charset=utf-8', JSON.stringify({ error: msg, ...e.extra })) : send(known ? e.code : 500, 'text/plain; charset=utf-8', msg);
    }
  }
  return { handler, db, dirs };
}
