// Adds an admin or resets a password: SHOP=... DATABASE_URL=... npm run admin -- you@example.com
import { randomBytes } from 'node:crypto';
import { connect, setup, setAdmin } from '../server/db.mjs';
const db = connect(process.env.SHOP), pass = randomBytes(12).toString('base64url');
await setup(db); await setAdmin(db, process.argv[2] || '', pass);
console.log(`Sign in at /admin with ${process.argv[2]}\nPassword: ${pass}\nChange it after you sign in.`);
await db.sql.end();
