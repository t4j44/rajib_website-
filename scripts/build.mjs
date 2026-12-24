// Vercel build: collects one shop's files in /public and prepares its database.
import fs from 'node:fs';
import { SHOPS } from '../server/db.mjs';
const shop = process.env.SHOP; if (!SHOPS.includes(shop)) throw new Error(`Set SHOP to ${SHOPS.join(' or ')}`);
fs.rmSync('public', { recursive: true, force: true });
fs.cpSync(`sites/${shop}/public`, 'public', { recursive: true }); fs.cpSync('shared', 'public', { recursive: true });
await import('./setup.mjs');
