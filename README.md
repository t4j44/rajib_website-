# Tec plus and Gaucia Electronics

Two online shops that share one backend. Each has its own design, products, orders and admin sign-in.

| | Tec plus | Gaucia Electronics |
| --- | --- | --- |
| Sells | Gadgets and accessories | Home and personal electronics |
| Look | White and ink blue, red plus sign, rounded tiles | Deep teal and tangerine, department-store shelves |
| Setting | `SHOP=tec-plus` | `SHOP=gaucia` |

Customers browse, order with cash on delivery, and track the order by number. You run everything from `/admin`.

## Try it on your computer

Needs [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

- Tec plus: http://localhost:4390 and http://localhost:4390/admin
- Gaucia: http://localhost:4391 and http://localhost:4391/admin

The local sign-in is saved in `.local/admin.txt`. Everything in `.local/` stays on your computer. Local products and orders do not move to the live shop.

## Put it online

1. Create a free Postgres database, for example at [Neon](https://neon.tech). One database can hold both shops. Copy its **pooled** connection address.
2. On [Vercel](https://vercel.com), import this repository **twice**, once per shop.
3. Give each project these environment variables:

| Name | Value |
| --- | --- |
| `SHOP` | `tec-plus` or `gaucia` |
| `DATABASE_URL` | The database address |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your first sign-in, at least 10 characters. Delete `ADMIN_PASSWORD` after the first deploy |
| `NODEJS_HELPERS` | `0` |
| `SITE_URL` | `https://your-domain.com`, once you have a domain |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Optional. A message for each new order |

4. Deploy. The first deploy creates the tables and sample products.

Any other Node host works too: set the same variables, run `npm run setup` once, then `npm start`. Behind a proxy, also set `TRUST_PROXY=1`.

Check that your hosting plan allows a business site. Vercel's free plan is for non-commercial use.

## Open the shop

A new shop is closed: people can look, but not order, and search engines are told not to list it. In `/admin`:

1. **Shop details**: add your phone or WhatsApp number. Check the delivery charges and page text.
2. **Products**: add yours, then **remove all samples**.
3. **Banners**: check the pictures and links on the home page.
4. **Shop details**: press **Open the shop**.

Forgot the password? Run `npm run admin -- you@example.com` with `SHOP` and `DATABASE_URL` set.

## How orders stay correct

- Prices, delivery and stock are worked out on the server. The browser's numbers are never trusted.
- Two customers cannot buy the same last item, and pressing the button twice makes one order.
- A combo takes stock from the products inside it. Cancelling or returning an order puts the items back.
- Tracking needs the order number and the last 4 digits of the phone, and never shows the name or address.

`npm test` checks all of this against a real, temporary Postgres.

There is no online payment (bKash, Nagad, cards) and there are no customer accounts.

## Files

| Path | What it is |
| --- | --- |
| `sites/<shop>/public/` | That shop's design, pictures, fonts and logo |
| `sites/<shop>/seed.json` | Sample products and starting text, used once for an empty database |
| `shared/` | Shop pages (`app.js`) and admin, used by both |
| `server/` | Orders, stock, sign-in, page rendering, database tables |
| `api/`, `vercel.json` | Vercel entry point |

Product pictures are original 3D renders. Sample names, prices, delivery charges and policy text need your check before you open.
