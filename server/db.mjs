import postgres from 'postgres';
import fs from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const SHOPS = ['tec-plus', 'gaucia'];
export function connect(shop, url = process.env.DATABASE_URL) {
  if (!SHOPS.includes(shop)) throw new Error(`Set SHOP to one of: ${SHOPS.join(', ')}`);
  if (!url) throw new Error('DATABASE_URL is not set');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  // prepare:false keeps this working behind pooled connections (Neon, Supabase).
  const sql = postgres(url, { max: process.env.VERCEL ? 3 : 10, prepare: false, idle_timeout: 20, connect_timeout: 10, ssl: local || /sslmode=/.test(url) ? undefined : 'require', onnotice() {} });
  const schema = shop.replace('-', '_');
  return { sql, schema, shop, t: name => sql(`${schema}.${name}`) };
}

export async function setup(db) {
  const { sql, t, schema, shop } = db;
  await sql.unsafe(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').replaceAll(':s.', `${schema}.`).replace(':s;', `${schema};`));
  const [has] = await sql`select 1 from ${t('settings')}`;
  if (has) return false;
  const seed = JSON.parse(fs.readFileSync(new URL(`../sites/${shop}/seed.json`, import.meta.url), 'utf8'));
  await sql.begin(async q => {
    await q`insert into ${t('settings')} (data) values (${q.json({ ...seed.settings, banners: seed.banners, open: false })}) on conflict do nothing`;
    let i = 0;
    for (const c of seed.categories) await q`insert into ${t('categories')} ${q({ ...c, sort: i++ })} on conflict do nothing`;
    i = seed.products.length;
    for (const p of seed.products) await q`insert into ${t('products')} (id,name,category,price,was,flash_price,images,text,features,specs,options,items,stock,featured,is_new,cutout,sample,sort)
      values (${p.id},${p.name},${p.category || null},${p.price},${p.was || 0},${p.flash || null},${q.json(p.images)},${p.text},${q.json(p.features)},${q.json(p.specs)},${q.json(p.options)},${q.json(p.items)},${p.items.length ? null : 20},${p.featured || 0},${p.isNew},true,true,${i--}) on conflict do nothing`;
  });
  return true;
}

export const hashPass = p => { const s = randomBytes(16); return `${s.toString('hex')}:${scryptSync(p, s, 64).toString('hex')}`; };
export const checkPass = (p, h) => { const [s, k] = h.split(':'), a = Buffer.from(k, 'hex'); return timingSafeEqual(a, scryptSync(p, Buffer.from(s, 'hex'), 64)); };
export async function setAdmin({ sql, t }, email, pass) {
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email');
  if (pass.length < 10) throw new Error('Password needs at least 10 characters');
  const [a] = await sql`insert into ${t('admins')} (email, pass) values (${email.toLowerCase()}, ${hashPass(pass)}) on conflict (email) do update set pass = excluded.pass returning id`;
  await sql`delete from ${t('sessions')} where admin_id = ${a.id}`;
}
