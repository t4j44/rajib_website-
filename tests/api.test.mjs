// Runs both shops against a throwaway Postgres and checks what must never go wrong.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';
import { connect, setup, setAdmin } from '../server/db.mjs';
import { serve } from '../server/index.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shops-')), url = 'postgres://shop:shop@127.0.0.1:54391/postgres';
const pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'db'), user: 'shop', password: 'shop', port: 54391, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog() {}, onError() {} });
let tec, gau, sid;
const login = { email: 'owner@shop.test', password: 'a test password' };

before(async () => {
  await pg.initialise(); await pg.start();
  for (const s of ['tec-plus', 'gaucia']) { const d = connect(s, url); assert.equal(await setup(d), true); assert.equal(await setup(d), false); await setAdmin(d, login.email, login.password); await d.sql.end(); }
  tec = await serve('tec-plus', 0, url, '127.0.0.1'); gau = await serve('gaucia', 0, url, '127.0.0.1');
});
after(async () => { await tec?.stop(); await gau?.stop(); await pg.stop(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

const base = s => `http://127.0.0.1:${s.port}`;
async function call(s, p, data, h = {}) {
  const r = await fetch(base(s) + p, data === undefined ? { headers: h } : { method: 'POST', headers: { 'content-type': 'application/json', origin: base(s), ...h }, body: Buffer.isBuffer(data) ? data : JSON.stringify(data) });
  const text = await r.text(); let json; try { json = JSON.parse(text); } catch { /* not json */ }
  return { code: r.status, text, json, headers: r.headers };
}
const boss = (p, data) => call(tec, '/api/admin/' + p, data, { cookie: sid });
const db = () => tec.db, row = async id => (await db().sql`select * from ${db().t('products')} where id = ${id}`)[0];
const forget = () => db().sql`delete from ${db().t('hits')}`; // resets the rate limits between tests
const order = (lines, expect, more = {}) => ({ name: 'Test Buyer', phone: '01712345678', address: 'House 1, Road 2, Dhaka', area: 'inside', note: '', key: randomUUID(), lines, expect, ...more });
const place = (...a) => call(tec, '/api/orders', order(...a));
const item = async (name, price, stock, more = {}) => (await boss('product', { name, price, stock, category: 'audio', active: true, ...more })).json.id;

test('a new shop is closed, and cannot open with samples or without a phone', async () => {
  const p = await row('wireless-earbuds'); assert.ok(p);
  assert.equal((await place([{ id: p.id, qty: 1 }], 1)).code, 403);
  assert.equal((await boss('all')).code, 401);
  assert.equal((await call(tec, '/api/login', { ...login, password: 'wrong' })).code, 401);
  const r = await call(tec, '/api/login', login); assert.equal(r.code, 200);
  const c = r.headers.get('set-cookie'); assert.match(c, /HttpOnly; SameSite=Strict/); sid = c.split(';')[0];
  assert.equal((await boss('settings', { open: true })).code, 400);
  assert.equal((await boss('settings', { phone: '01712345678', open: true })).code, 400, 'samples still there');
  assert.equal((await boss('samples/delete', {})).code, 200);
  assert.equal((await boss('settings', { phone: '01712345678', open: true })).code, 400, 'nothing to sell');
  assert.ok(await item('First', 500, 10));
  assert.equal((await boss('settings', { phone: '01712345678', deliveryInside: 70, deliveryOutside: 130, open: true })).code, 200);
});

test('an order uses server prices, takes stock and can be tracked', async () => {
  await forget(); const id = await item('Buds', 1000, 5);
  assert.equal((await place([{ id, qty: 2 }], 1)).code, 409, 'a made-up total is refused');
  assert.equal((await place([{ id, qty: 2, price: 1 }], 2070)).code, 200);
  assert.equal((await row(id)).stock, 3);
  const o = await place([{ id, qty: 1 }], 1130, { area: 'outside' }); assert.equal(o.json.total, 1130);
  const t = await call(tec, '/api/track', { no: o.json.no, last4: '5678' });
  assert.equal(t.json.status, 'new'); assert.equal(t.json.items[0].name, 'Buds');
  for (const k of ['name', 'phone', 'address', 'id']) assert.equal(k in t.json, false, `tracking must not show ${k}`);
  assert.equal((await call(tec, '/api/track', { no: o.json.no, last4: '0000' })).code, 404);
});

test('bad orders are refused', async () => {
  await forget(); const id = await item('Strict', 100, 5, { options: ['Red', 'Blue'] });
  const bad = [[[], 70], [[{ id, qty: 0, opt: 'Red' }], 70], [[{ id, qty: -1, opt: 'Red' }], 70], [[{ id, qty: 1.5, opt: 'Red' }], 220], [[{ id, qty: 1, opt: 'Green' }], 170], [[{ id, qty: 1 }], 170], [[{ id: 'nope', qty: 1 }], 170], [[{ id, qty: 1, opt: 'Red' }], 170, { phone: '123' }], [[{ id, qty: 1, opt: 'Red' }], 170, { area: 'moon' }], [[{ id, qty: 1, opt: 'Red' }], 170, { website: 'spam' }]];
  for (const b of bad) assert.ok([400, 409].includes((await place(...b)).code), JSON.stringify(b));
  assert.equal((await row(id)).stock, 5);
  assert.equal((await place([{ id, qty: 3, opt: 'Red' }, { id, qty: 3, opt: 'Blue' }], 670)).code, 409, 'options share one stock');
});

test('two people cannot buy the same last item', async () => {
  await forget(); const id = await item('Last one', 100, 1);
  const r = await Promise.all(Array.from({ length: 8 }, () => place([{ id, qty: 1 }], 170)));
  assert.equal(r.filter(x => x.code === 200).length, 1); assert.equal(r.filter(x => x.code === 409).length, 7);
  assert.equal((await row(id)).stock, 0);
});

test('pressing the button twice makes one order', async () => {
  await forget(); const id = await item('Double', 100, 9), body = order([{ id, qty: 1 }], 170);
  const r = await Promise.all([1, 2, 3].map(() => call(tec, '/api/orders', body)));
  assert.deepEqual(r.map(x => x.code), [200, 200, 200]); assert.equal(new Set(r.map(x => x.json.no)).size, 1);
  assert.equal((await row(id)).stock, 8);
});

test('combos take stock from their parts, and cancelling gives it back once', async () => {
  await forget(); const a = await item('Part A', 300, 5), b = await item('Part B', 300, 2), c = await item('Set', 500, '', { items: [a, b] });
  assert.equal((await place([{ id: c, qty: 2 }, { id: b, qty: 1 }], 1370)).code, 409, 'three of B needed, two exist');
  const o = await place([{ id: c, qty: 2 }], 1070); assert.equal(o.code, 200);
  const stock = async () => [(await row(a)).stock, (await row(b)).stock];
  assert.deepEqual(await stock(), [3, 0]);
  const id = (await boss('orders?q=' + o.json.no)).json.orders[0].id;
  await boss('order', { id, status: 'cancelled' }); await boss('order', { id, status: 'cancelled' }); assert.deepEqual(await stock(), [5, 2]);
  await boss('order', { id, status: 'new' }); assert.deepEqual(await stock(), [3, 0]);
  await boss('order', { id, status: 'returned' }); assert.equal((await place([{ id: b, qty: 1 }], 370)).code, 200);
  assert.equal((await boss('order', { id, status: 'new' })).code, 409, 'not enough left to reopen');
  assert.equal((await boss('product/delete', { id: a })).code, 409, 'part of a combo');
});

test('flash prices end on time and free delivery works', async () => {
  await forget(); const id = await item('Flash', 1000, 9, { flash_price: 800 });
  assert.equal((await place([{ id, qty: 1 }], 870)).code, 200);
  await boss('settings', { flashEnds: '2020-01-01T00:00:00Z' }); assert.equal((await place([{ id, qty: 1 }], 870)).code, 409); assert.equal((await place([{ id, qty: 1 }], 1070)).code, 200);
  await boss('settings', { flashEnds: '', freeDeliveryOver: 800 }); assert.equal((await place([{ id, qty: 1 }], 800)).code, 200);
  await boss('settings', { freeDeliveryOver: 0 });
});

test('other websites and signed-out visitors cannot change anything', async () => {
  await forget();
  for (const origin of ['https://evil.example', 'null', '']) assert.equal((await call(tec, '/api/admin/settings', { open: false }, { cookie: sid, origin })).code, 403);
  for (const p of ['order', 'product', 'product/delete', 'samples/delete', 'settings', 'categories', 'photo', 'message']) assert.equal((await call(tec, '/api/admin/' + p, {})).code, 401, p);
  for (const p of ['all', 'orders', 'orders.csv']) assert.equal((await call(tec, '/api/admin/' + p)).code, 401, p);
  for (const p of ['/server/db.mjs', '/..%2f..%2fserver/db.mjs', '/%2e%2e/seed.json', '/.env', '/seed.json']) { const r = await call(tec, p); assert.equal(r.code, 404, p); }
});

test('guessing is slowed down', async () => {
  await forget(); let last;
  for (let i = 0; i < 11; i++) last = await call(tec, '/api/login', { ...login, password: 'guess' + i });
  assert.equal(last.code, 429); await forget();
  for (let i = 0; i < 21; i++) last = await call(tec, '/api/track', { no: '1', last4: '1' });
  assert.equal(last.code, 429); await forget();
});

test('pages escape what people type, and spreadsheets do not run it', async () => {
  const x = '</script><img src=x onerror=alert(1)>', id = await item(x, 100, 9, { text: x });
  const r = await call(tec, '/product/' + id); assert.equal(r.code, 200); assert.equal(r.text.includes('<img src=x'), false);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal((await place([{ id, qty: 1 }], 170, { name: '=1+1' })).code, 200);
  assert.ok((await boss('orders.csv')).text.includes(`"'=1+1"`));
});

test('photos upload, and other files are refused', async () => {
  const w = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(20)]);
  const r = await boss('photo', w); assert.equal(r.code, 200); assert.equal((await call(tec, r.json.path)).headers.get('content-type'), 'image/webp');
  assert.equal((await boss('photo', Buffer.from('<html>'))).code, 400);
});

test('every page opens in both shops, and the shops stay separate', async () => {
  for (const s of [tec, gau]) for (const p of ['/', '/shop', '/combos', '/flash-sale', '/checkout', '/saved', '/track', '/about', '/contact', '/delivery', '/returns', '/privacy', '/terms', '/admin', '/robots.txt', '/sitemap.xml', '/api/health', '/app.js', '/theme.js', '/style.css', '/fonts.css', '/admin.js', '/admin.css']) assert.equal((await call(s, p)).code, 200, p);
  assert.equal((await call(gau, '/product/buds')).code, 404); assert.equal((await call(gau, '/nope')).code, 404);
  assert.equal((await call(gau, '/api/admin/all', undefined, { cookie: sid })).code, 401, 'a Tec plus sign-in must not open Gaucia');
  const [n] = await gau.db.sql`select count(*)::int n from ${gau.db.t('orders')}`; assert.equal(n.n, 0);
});

test('messages arrive and signing out works', async () => {
  await forget(); assert.equal((await call(tec, '/api/messages', { name: 'A', phone: '01712345678', body: 'Hello' })).code, 200);
  assert.equal((await boss('all')).json.messages[0].body, 'Hello');
  assert.equal((await boss('logout', {})).code, 200); assert.equal((await boss('all')).code, 401);
});
