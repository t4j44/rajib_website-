// Runs both shops on this computer with a private local database in .local/
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';
import { connect, setup, setAdmin } from '../server/db.mjs';
import { serve } from '../server/index.mjs';
const dir = '.local/db', fresh = !fs.existsSync(dir + '/PG_VERSION');
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'shop', password: 'shop', port: 54390, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog() {}, onError() {} });
if (fresh) await pg.initialise();
await pg.start();
const url = 'postgres://shop:shop@127.0.0.1:54390/postgres';
const file = '.local/admin.txt'; if (!fs.existsSync(file)) fs.writeFileSync(file, `owner@shop.test\n${randomBytes(9).toString('base64url')}\n`);
const [email, pass] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
let port = 4390;
for (const shop of ['tec-plus', 'gaucia']) {
  const db = connect(shop, url); await setup(db);
  if (!(await db.sql`select 1 from ${db.t('admins')} limit 1`).length) await setAdmin(db, email, pass);
  await db.sql.end(); await serve(shop, port, url, '127.0.0.1');
  console.log(`${shop}: http://localhost:${port}   admin: http://localhost:${port++}/admin`);
}
console.log(`Local admin sign-in is saved in ${file}`);
const stop = async () => { await pg.stop(); process.exit(); }; process.on('SIGINT', stop); process.on('SIGTERM', stop);
