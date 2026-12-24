import fs from 'node:fs';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const js = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');
const PAGES = { '/': 'home', '/shop': 'shop', '/combos': 'combos', '/flash-sale': 'flash', '/checkout': 'checkout', '/saved': 'wishlist', '/track': 'orders', '/about': 'about', '/contact': 'contact', '/delivery': 'delivery', '/returns': 'returns', '/privacy': 'privacy', '/terms': 'terms' };
const TITLES = { shop: 'Shop all products', combos: 'Combo deals', flash: 'Flash sale', checkout: 'Checkout', wishlist: 'Saved items', orders: 'Track your order', about: 'About', contact: 'Contact', delivery: 'Delivery', returns: 'Returns', privacy: 'Privacy', terms: 'Terms' };
const meta = {};
const site = shop => meta[shop] ??= JSON.parse(fs.readFileSync(new URL(`../sites/${shop}/site.json`, import.meta.url), 'utf8'));

export function page(path, { shop, store, ver, origin }) {
  const m = site(shop), { settings: s, products, categories } = store, name = s.name, clean = path.length > 1 ? path.replace(/\/$/, '') : path;
  if (clean === '/robots.txt') return { code: 200, type: 'text/plain; charset=utf-8', body: `User-agent: *\n${s.open ? 'Disallow: /admin\nDisallow: /checkout\nDisallow: /api/' : 'Disallow: /'}\nSitemap: ${origin}/sitemap.xml\n` };
  if (clean === '/sitemap.xml') return { code: 200, type: 'application/xml; charset=utf-8', body: `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/shop', '/combos', '/about', '/contact', '/delivery', '/returns', ...products.map(p => '/product/' + p.id)].map(u => `<url><loc>${esc(origin + u)}</loc></url>`).join('')}</urlset>` };
  if (clean === '/admin') return { code: 200, private: true, body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Admin | ${esc(name)}</title><link rel="icon" href="/brand/icon.svg"><link rel="stylesheet" href="/fonts.css?v=${ver}"><link rel="stylesheet" href="/admin.css?v=${ver}"></head><body style="--a:${m.color};--b:${m.accent}"><main id="m"></main><div class="toast" role="status"></div><script src="/admin.js?v=${ver}"></script></body></html>` };
  let code = 200, kind = PAGES[clean], title, desc = m.description, image = '/brand/share.png', ld, fallback = '';
  const id = /^\/product\/([\w-]+)$/.exec(clean)?.[1];
  if (id) {
    const p = products.find(p => p.id === id);
    if (p) {
      kind = 'product'; title = `${p.name} | ${name}`; desc = (p.text || p.name).slice(0, 160); image = p.images[0] || image;
      fallback = `<div class="wrap"><h1>${esc(p.name)}</h1><p>${s.currency}${p.price}</p><p>${esc(p.text)}</p></div>`;
      if (!p.sample) ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.text, image: p.images.map(i => origin + i), offers: { '@type': 'Offer', price: p.price, priceCurrency: 'BDT', url: `${origin}/product/${p.id}`, availability: `https://schema.org/${p.stock ? 'InStock' : 'OutOfStock'}` } };
    }
  }
  if (!kind) { kind = '404'; code = 404; title = `Page not found | ${name}`; }
  title ??= kind === 'home' ? m.title : `${TITLES[kind]} | ${name}`;
  const noindex = !s.open || ['404', 'checkout', 'wishlist', 'orders'].includes(kind);
  return { code, body: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(origin + clean)}">`}
<meta name="theme-color" content="${m.color}"><meta property="og:type" content="${kind === 'product' ? 'product' : 'website'}"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(origin + image)}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/brand/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/brand/icon-180.png">
${m.preload.map(f => `<link rel="preload" href="/fonts/${f}" as="font" type="font/woff2" crossorigin>`).join('')}<link rel="stylesheet" href="/fonts.css?v=${ver}"><link rel="stylesheet" href="/style.css?v=${ver}">${ld ? `<script type="application/ld+json">${js(ld)}</script>` : ''}</head>
<body data-page="${kind}"><a class="skip" href="#main">Skip to content</a><header id="header"></header><main id="main" tabindex="-1">${fallback || `<noscript><p class="wrap">Please turn on JavaScript to use the shop.</p></noscript>`}</main><footer id="footer"></footer>
<script type="application/json" id="store">${js({ ...store, settings: { ...s, pages: s.pages || {} } })}</script><script src="/theme.js?v=${ver}"></script><script src="/app.js?v=${ver}"></script></body></html>` };
}
