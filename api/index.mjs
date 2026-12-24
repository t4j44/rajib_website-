import { createApp } from '../server/app.mjs';
const app = createApp(process.env.SHOP);
export const config = { api: { bodyParser: false } };
export default (req, res) => app.handler(req, res);
