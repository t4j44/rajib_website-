# Tec plus

Online gadget shop. Plain HTML, CSS and JavaScript, with no build step.

## Add your products

1. Double-click **Manage products.bat** (needs [Node.js](https://nodejs.org)).
2. In **Shop details**, add your WhatsApp number. Orders are sent there.
3. In **Products**, add your items, then use **remove all samples**.
4. Commit and push. Everything is saved in `data/store.js` and `assets/img/products/`.

On Mac or Linux, run `node server.mjs` and open http://localhost:4390/admin/.

## How orders work

The customer checks out, then sends the order to your WhatsApp as a ready-written message. There is no online payment, customer login or order database. "Your orders" lists orders started on that device.

## Put it online

It is a static site, so GitHub Pages, Netlify or Cloudflare Pages can host this folder as it is. `server.mjs` is only for your own computer.

## Files

| Path | What it is |
| --- | --- |
| `data/store.js` | Products, combos, categories, banners, shop details |
| `assets/app.js`, `assets/style.css` | The storefront |
| `admin/`, `server.mjs` | Product manager (local only) |
| `assets/brand/` | Logo files and share image |

## Brand

The mark is a T with one piece added on top, which makes a plus.

Ink blue `#16275C`, plus red `#E23C14` (buttons `#D2350E`), sun yellow `#FFC02E`, white. Headings are Archivo Expanded, text is Figtree.

The sample product images are original 3D renders. Sample names, prices, delivery charges and policy text need your check before opening the shop.
