// Creates the tables, adds sample products to an empty shop, and makes the first admin.
import { connect, setup, setAdmin } from '../server/db.mjs';
const db = connect(process.env.SHOP);
console.log(await setup(db) ? `${db.shop}: new shop created with sample products` : `${db.shop}: database is up to date`);
const { ADMIN_EMAIL: e, ADMIN_PASSWORD: p } = process.env;
if (e && p && !(await db.sql`select 1 from ${db.t('admins')} limit 1`).length) { await setAdmin(db, e, p); console.log('First admin created'); }
await db.sql.end();
