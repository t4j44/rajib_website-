import { randomInt } from 'node:crypto';
export class Oops extends Error { constructor(code, msg, extra) { super(msg); this.code = code; this.extra = extra; } }

export const flashLive = s => !s.flashEnds || new Date(s.flashEnds) > new Date();
export const priceOf = (p, s) => p.flash_price != null && flashLive(s) ? p.flash_price : p.price;
export const deliveryFee = (s, area, subtotal) => s.freeDeliveryOver > 0 && subtotal >= s.freeDeliveryOver ? 0 : area === 'inside' ? s.deliveryInside : s.deliveryOutside;
export const cleanPhone = v => { const d = String(v ?? '').replace(/[\s()-]/g, '').replace(/^\+?88/, ''); return /^01[3-9]\d{8}$/.test(d) ? d : null; };
const str = (v, max) => String(v ?? '').replace(/\u0000/g, '').trim().slice(0, max);

export async function placeOrder({ sql, t }, body) {
  const name = str(body.name, 80), phone = cleanPhone(body.phone), address = str(body.address, 400), note = str(body.note, 400), area = body.area, key = String(body.key ?? '');
  if (!name) throw new Oops(400, 'Enter your name.');
  if (!phone) throw new Oops(400, 'Enter an 11-digit mobile number starting with 01.');
  if (address.length < 8) throw new Oops(400, 'Enter your full address, including the area and district.');
  if (!['inside', 'outside'].includes(area)) throw new Oops(400, 'Choose a delivery area.');
  if (!/^[0-9a-f-]{36}$/i.test(key)) throw new Oops(400, 'Please reload the page and try again.');
  const lines = (Array.isArray(body.lines) ? body.lines : []).slice(0, 40).map(l => ({ id: String(l?.id ?? ''), opt: str(l?.opt, 60), qty: Number(l?.qty) }));
  if (!lines.length) throw new Oops(400, 'Your cart is empty.');
  if (lines.some(l => !Number.isInteger(l.qty) || l.qty < 1 || l.qty > 20)) throw new Oops(400, 'You can order up to 20 of each item.');

  return sql.begin(async q => {
    const [{ data: s }] = await q`select data from ${t('settings')}`;
    // Pressing the button twice, or retrying on a bad connection, returns the same order.
    await q`select pg_advisory_xact_lock(hashtext(${key}))`;
    const [dupe] = await q`select no, total from ${t('orders')} where key = ${key}`;
    if (dupe) return { ...dupe, repeat: true };
    if (!s.open) throw new Oops(403, 'We are not taking orders yet. Please check back soon.');
    const ids = [...new Set(lines.map(l => l.id))];
    const parts = await q`select items from ${t('products')} where id in ${q(ids)}`;
    // Locked in id order, so two customers can never buy the same last item.
    const rows = await q`select * from ${t('products')} where id in ${q([...new Set([...ids, ...parts.flatMap(p => p.items)])])} order by id for update`;
    const by = new Map(rows.map(r => [r.id, r])), need = new Map(), items = [];
    for (const l of lines) {
      const p = by.get(l.id);
      if (!p?.active) throw new Oops(409, 'Something in your cart is no longer sold. Please check your cart.', { gone: l.id });
      if (p.options.length ? !p.options.includes(l.opt) : l.opt) throw new Oops(409, `Please choose an option for ${p.name} again.`, { gone: l.id });
      const takes = p.items.length ? p.items : [p.id];
      for (const id of takes) { if (!by.get(id)?.active) throw new Oops(409, `${p.name} is not available right now.`); need.set(id, (need.get(id) || 0) + l.qty); }
      items.push({ product_id: p.id, name: p.name, opt: l.opt, qty: l.qty, price: priceOf(p, s), takes });
    }
    for (const [id, n] of need) { const p = by.get(id); if (p.stock != null && p.stock < n) throw new Oops(409, p.stock ? `Only ${p.stock} left of ${p.name}.` : `${p.name} has sold out.`); }
    const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0), delivery = deliveryFee(s, area, subtotal), total = subtotal + delivery;
    if (Number(body.expect) !== total) throw new Oops(409, 'A price changed while you were shopping. Please check the new total.', { refresh: true });
    for (const [id, n] of need) await q`update ${t('products')} set stock = stock - ${n} where id = ${id} and stock is not null`;
    let o;
    for (let i = 0; !o && i < 8; i++) [o] = await q`insert into ${t('orders')} ${q({ no: String(randomInt(100000, 1000000)), key, name, phone, address, area, note, subtotal, delivery, total })} on conflict (no) do nothing returning id, no, total`;
    if (!o) throw new Error('No free order number');
    for (const i of items) await q`insert into ${t('order_items')} (order_id, product_id, name, opt, qty, price, takes) values (${o.id}, ${i.product_id}, ${i.name}, ${i.opt}, ${i.qty}, ${i.price}, ${q.json(i.takes)})`;
    await q`insert into ${t('order_events')} (order_id, status) values (${o.id}, 'new')`;
    return { no: o.no, total: o.total };
  });
}

const BACK = ['cancelled', 'returned'];
export async function setStatus({ sql, t }, id, status) {
  return sql.begin(async q => {
    const [o] = await q`select id, status from ${t('orders')} where id = ${id} for update`;
    if (!o) throw new Oops(404, 'Order not found');
    if (o.status === status) return;
    const was = BACK.includes(o.status), now = BACK.includes(status);
    if (was !== now) { // items go back on the shelf, or come off it again
      const need = new Map();
      for (const i of await q`select qty, takes from ${t('order_items')} where order_id = ${id}`) for (const p of i.takes) need.set(p, (need.get(p) || 0) + i.qty);
      for (const [p, n] of [...need].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
        const [r] = await q`select name, stock from ${t('products')} where id = ${p} for update`;
        if (!r || r.stock == null) continue;
        if (!now && r.stock < n) throw new Oops(409, `Not enough stock of ${r.name} to reopen this order.`);
        await q`update ${t('products')} set stock = stock + ${now ? n : -n} where id = ${p}`;
      }
    }
    await q`update ${t('orders')} set status = ${status} where id = ${id}`;
    await q`insert into ${t('order_events')} (order_id, status) values (${id}, ${status})`;
  });
}

export async function track({ sql, t }, no, last4) {
  const [o] = await sql`select id, no, status, area, subtotal, delivery, total, created_at from ${t('orders')} where no = ${String(no ?? '').trim()} and right(phone, 4) = ${String(last4 ?? '').trim()}`;
  if (!o) throw new Oops(404, 'We can’t find that order. Check the order number and the last 4 digits of your phone.');
  const items = await sql`select name, opt, qty, price from ${t('order_items')} where order_id = ${o.id} order by id`;
  const events = await sql`select status, at from ${t('order_events')} where order_id = ${o.id} order by id`;
  delete o.id; return { ...o, items, events };
}
