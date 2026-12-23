/* Tec plus storefront. All content comes from data/store.js. */
(() => {
const { settings: S, banners, categories: CATS, products: ALL } = window.STORE;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^(https?:|tel:|mailto:|[\w./?=&%#-]+$)/i.test(u || '') && !/^\s*javascript:/i.test(u) ? esc(u) : '#';
const money = n => S.currency + Number(n || 0).toLocaleString('en-US');
const Q = new URLSearchParams(location.search), page = document.body.dataset.page;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('tecplus.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('tecplus.' + k, JSON.stringify(v)); } catch { /* private mode */ } };

const byId = id => ALL.find(p => p.id === id), cat = id => CATS.find(c => c.id === id);
const isCombo = p => p.items?.length > 0;
const goods = ALL.filter(p => !isCombo(p)), combos = ALL.filter(isCombo);
const flashOn = !S.flashEnds || new Date(S.flashEnds) > new Date();
const flash = flashOn ? ALL.filter(p => p.flash) : [];
const wa = text => S.whatsapp ? `https://wa.me/${S.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : '';

const paths = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', cart: '<path d="M2 3h3l2.6 12h11L21 7H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  heart: '<path d="M12 20.5C5 16 2.5 12.300 2.500 8.800A4.800 4.800 0 0 1 12 7a4.800 4.800 0 0 1 9.500 1.800c0 3.500-2.500 7.200-9.500 11.700z"/>',
  truck: '<path d="M2 5h12v11H2zM14 9h4l4 4v3h-8"/><circle cx="7" cy="18" r="2"/><circle cx="17.500" cy="18" r="2"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>', x: '<path d="M5 5l14 14M19 5 5 19"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', home: '<path d="m3 11 9-8 9 8v10h-6v-6H9v6H3z"/>', shop: '<path d="M4 10v11h16V10M2 8l2-5h16l2 5a3.300 3.300 0 0 1-6.700 0 3.300 3.300 0 0 1-6.600 0A3.300 3.300 0 0 1 2 8z"/>',
  chat: '<path d="M4 4h16v12H10l-5 4v-4H4z"/>', cash: '<path d="M2 6h20v12H2z"/><circle cx="12" cy="12" r="3"/>', layers: '<path d="m12 3 10 5-10 5L2 8zM2 13l10 5 10-5"/>', phone: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2A17 17 0 0 1 3 5c0-1 1-2 2-2z"/>',
  mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>', pin: '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.500"/>', filter: '<path d="M3 5h18l-7 8v7l-4-2v-5z"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${paths[n]}</svg>`;
const mark = (t = '#16275c', p = '#e23c14') => `<svg viewBox="8 8 48 48" aria-hidden="true"><path fill="${t}" d="M8 24h48v16H40v16H24V40H8z"/><path fill="${p}" d="M24 8h16v16H24z"/></svg>`;

/* cart and saved items */
let cart = load('cart', []).filter(l => byId(l.id)), saved = load('saved', []).filter(byId);
const count = () => cart.reduce((n, l) => n + l.qty, 0), subtotal = () => cart.reduce((n, l) => n + l.qty * byId(l.id).price, 0);
const fee = area => S.freeDeliveryOver && subtotal() >= S.freeDeliveryOver ? 0 : area === 'inside' ? S.deliveryInside : S.deliveryOutside;
function add(id, opt = '', qty = 1) {
  const l = cart.find(l => l.id === id && l.opt === opt);
  l ? l.qty = Math.min(99, l.qty + qty) : cart.push({ id, opt, qty });
  sync();
}
function sync() {
  save('cart', cart); save('saved', saved);
  $$('.n-cart').forEach(e => e.textContent = count() || ''); $$('.n-saved').forEach(e => e.textContent = saved.length || '');
  $$('.fav').forEach(b => b.setAttribute('aria-pressed', saved.includes(b.dataset.fav)));
  drawCart(); if (page === 'checkout') drawSummary();
}
function toast(t) { const e = $('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); }

/* shared pieces */
const tint = p => cat(p.category)?.tint || '#dbe8ff';
const img = (p, eager) => `<img src="${safeUrl(p.images?.[0] || 'assets/brand/icon.svg')}" alt="" class="${p.cutout || !p.images?.length ? 'cut' : ''}" ${eager ? '' : 'loading="lazy"'} width="600" height="600">`;
const href = p => `product.html?id=${encodeURIComponent(p.id)}`;
const pct = p => p.was > p.price ? Math.round((1 - p.price / p.was) * 100) : 0;
const card = p => `<article class="card ${p.stock ? '' : 'out'}">
  <div class="pic" style="background:${esc(tint(p))}">${img(p)}</div>${pct(p) ? `<span class="off">${pct(p)}% off</span>` : ''}
  <button class="fav" data-fav="${esc(p.id)}" aria-pressed="${saved.includes(p.id)}" aria-label="Save ${esc(p.name)}">${ic('heart')}</button>
  <div class="cb"><h3><a href="${href(p)}">${esc(p.name)}</a></h3><div class="buy"><div class="pr"><b>${money(p.price)}</b>${pct(p) ? `<s>${money(p.was)}</s><em>Save ${money(p.was - p.price)}</em>` : ''}</div>
  ${p.stock ? `<button class="add" data-add="${esc(p.id)}" aria-label="${p.options?.length ? 'Choose options for' : 'Add'} ${esc(p.name)}${p.options?.length ? '' : ' to cart'}">${ic('cart')}</button>` : '<span>Sold out</span>'}</div></div></article>`;
const head = (t, sub, link, label = 'View all') => `<div class="sh"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${link ? `<a class="more" href="${link}">${label} ${ic('right')}</a>` : ''}</div>`;
const empty = (t, sub, link = 'shop.html', label = 'Browse products') => `<div class="empty">${mark('#dbe8ff')}<h2>${t}</h2><p>${sub}</p><a class="btn" href="${link}">${label}</a></div>`;
const main = $('#main');

/* frame */
const navOn = Q.get('cat');
$('#header').innerHTML = `${ALL.some(p => p.sample) ? '<div class="sample">Preview shop with sample products and prices</div>' : ''}
<div class="wrap top"><button class="ic menu-b" data-open="menu" aria-label="Open menu">${ic('menu')}</button>
<a class="logo" href="index.html" aria-label="${esc(S.name)} home">${mark()}<span>${esc(S.name)}</span></a>
<form class="search" action="shop.html" role="search"><label class="sr" for="q">Search products</label><input id="q" name="q" type="search" placeholder="Search for earbuds, chargers, fans" value="${esc(Q.get('q') || '')}">${ic('search')}</form>
<div class="acts"><a class="btn ink hide" href="shop.html">${ic('shop')}Shop</a><a class="ic hide" href="track-order.html" aria-label="Your orders" title="Your orders">${ic('truck')}</a>
<a class="ic" href="wishlist.html" aria-label="Saved items" title="Saved items">${ic('heart')}<span class="n n-saved"></span></a><button class="ic" data-open="cart" aria-label="Open cart" title="Cart">${ic('cart')}<span class="n n-cart"></span></button></div></div>
<nav class="nav" aria-label="Categories"><ul class="wrap"><li><a class="hot" href="flash-sale.html" ${page === 'flash' ? 'aria-current="page"' : ''}>${ic('bolt')}Flash sale</a></li><li><a href="combos.html" ${page === 'combos' ? 'aria-current="page"' : ''}>Combos</a></li>
${CATS.map(c => `<li><a href="shop.html?cat=${esc(c.id)}" ${navOn === c.id ? 'aria-current="page"' : ''}>${esc(c.name)}</a></li>`).join('')}</ul></nav>`;

const socials = ['facebook', 'instagram', 'youtube'].filter(k => S[k]);
$('#footer').innerHTML = `<div class="wrap"><div class="cols"><div><a class="logo" href="index.html">${mark('#fff', '#ff5a2e')}<span>${esc(S.name)}</span></a><p>${esc(S.tagline)}</p>
${S.phone ? `<p><a href="tel:${esc(S.phone)}">${esc(S.phone)}</a></p>` : ''}${S.email ? `<p><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` : ''}${S.address ? `<p>${esc(S.address)}</p>` : ''}</div>
<div><h2>Shop</h2><ul><li><a href="shop.html">All products</a></li><li><a href="flash-sale.html">Flash sale</a></li><li><a href="combos.html">Combo deals</a></li><li><a href="wishlist.html">Saved items</a></li></ul></div>
<div><h2>Help</h2><ul><li><a href="track-order.html">Your orders</a></li><li><a href="delivery.html">Delivery</a></li><li><a href="returns.html">Returns</a></li><li><a href="contact.html">Contact</a></li></ul></div>
<div><h2>${esc(S.name)}</h2><ul><li><a href="about.html">About</a></li><li><a href="privacy.html">Privacy</a></li><li><a href="terms.html">Terms</a></li>${socials.map(k => `<li><a href="${safeUrl(S[k])}" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a></li>`).join('')}</ul></div></div>
<div class="end">© ${new Date().getFullYear()} ${esc(S.name)}</div></div>`;

document.body.insertAdjacentHTML('beforeend', `<div class="shade"></div>
<aside class="drawer left" id="d-menu" role="dialog" aria-modal="true" aria-label="Menu" inert><div class="dh"><h2>Menu</h2><button class="ic" data-close aria-label="Close menu">${ic('x')}</button></div><nav class="db"><a href="shop.html">All products</a><a href="flash-sale.html">Flash sale</a><a href="combos.html">Combo deals</a>${CATS.map(c => `<a href="shop.html?cat=${esc(c.id)}">${esc(c.name)}</a>`).join('')}<a href="track-order.html">Your orders</a><a href="contact.html">Contact</a></nav></aside>
<aside class="drawer" id="d-cart" role="dialog" aria-modal="true" aria-label="Cart" inert></aside><div class="toast" role="status"></div>
<nav class="tabs" aria-label="Quick links"><a href="index.html" ${page === 'home' ? 'aria-current="page"' : ''}>${ic('home')}Home</a><a href="shop.html" ${page === 'shop' ? 'aria-current="page"' : ''}>${ic('shop')}Shop</a><button data-open="cart"><u>${ic('cart')}<span class="n n-cart"></span></u>Cart</button><a href="wishlist.html" ${page === 'wishlist' ? 'aria-current="page"' : ''}><u>${ic('heart')}<span class="n n-saved"></span></u>Saved</a></nav>
${S.whatsapp && page !== 'checkout' ? `<a class="wa" href="${wa(`Hi ${S.name}, I have a question.`)}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${ic('chat')}<span>WhatsApp us</span></a>` : ''}`);

const line = l => { const p = byId(l.id), k = `data-id="${esc(l.id)}" data-opt="${esc(l.opt)}"`; return `<li class="line"><i style="background:${esc(tint(p))}">${img(p)}</i><a href="${href(p)}">${esc(p.name)}${l.opt ? `<small>${esc(l.opt)}</small>` : ''}</a><b>${money(p.price * l.qty)}</b>
<div class="qty"><button data-step="-1" ${k} aria-label="One less">${ic('minus')}</button><output>${l.qty}</output><button data-step="1" ${k} aria-label="One more">${ic('plus')}</button></div><button class="rm" data-step="-999" ${k} aria-label="Remove ${esc(p.name)}">${ic('bin')}</button></li>`; };
function drawCart() {
  $('#d-cart').innerHTML = `<div class="dh"><h2>Your cart</h2><button class="ic" data-close aria-label="Close cart">${ic('x')}</button></div>` + (cart.length
    ? `<ul class="db">${cart.map(line).join('')}</ul><div class="df"><div class="sum tot"><span>Subtotal</span><span>${money(subtotal())}</span></div><a class="btn full" href="checkout.html">Checkout</a></div>`
    : `<div class="db">${empty('Your cart is empty', 'Add something you like and it will wait here for you.')}</div>`);
}
let last;
function open(n) { close(); last = document.activeElement; const d = $('#d-' + n); d.inert = false; d.classList.add('on'); $('.shade').classList.add('on'); document.body.style.overflow = 'hidden'; $('[data-close]', d).focus(); }
function close() { const o = $('.drawer.on'); if (!o) return; o.classList.remove('on'); o.inert = true; $('.shade').classList.remove('on'); document.body.style.overflow = ''; last?.focus(); }

document.addEventListener('click', e => {
  const t = q => e.target.closest(q); let b;
  if (b = t('[data-open]')) open(b.dataset.open);
  else if (t('[data-close]') || t('.shade')) close();
  else if (b = t('[data-fav]')) { const id = b.dataset.fav, had = saved.includes(id); saved = had ? saved.filter(x => x !== id) : [...saved, id]; sync(); toast(had ? 'Removed from saved items' : 'Saved for later'); if (page === 'wishlist') V.wishlist(); }
  else if (b = t('[data-add]')) { const p = byId(b.dataset.add); if (p.options?.length) location.href = href(p); else { add(p.id); open('cart'); } }
  else if (b = t('[data-step]')) { const l = cart.find(l => l.id === b.dataset.id && l.opt === b.dataset.opt), key = `[data-step="${b.dataset.step}"][data-id="${CSS.escape(b.dataset.id)}"]`; l.qty = Math.min(99, l.qty + +b.dataset.step); if (l.qty < 1) cart = cart.filter(x => x !== l); sync(); ($('#d-cart ' + key) || $('#d-cart [data-close]')).focus(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') close();
  const d = $('.drawer.on'); if (e.key !== 'Tab' || !d) return;
  const f = $$('a,button', d), a = f[0], z = f.at(-1);
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});

const deliveryLine = `${money(S.deliveryInside)} inside Dhaka, ${money(S.deliveryOutside)} outside Dhaka${S.freeDeliveryOver ? `. Free over ${money(S.freeDeliveryOver)}` : ''}`;
const crumb = (...a) => `<nav class="crumb" aria-label="Breadcrumb"><a href="index.html">Home</a>${a.map(([t, h]) => `<span aria-hidden="true">/</span>${h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}`).join('')}</nav>`;
const prose = (t, html) => main.innerHTML = `<div class="wrap prose"><div class="phead"><h1>${t}</h1></div>${html}</div>`;

const V = {
  home() {
    const picks = goods.filter(p => p.featured).sort((a, b) => a.featured - b.featured).slice(0, 4), fresh = goods.filter(p => p.isNew), [top, ...rest] = picks;
    const rows = CATS.filter(c => goods.filter(p => p.category === c.id).length);
    main.innerHTML = `<div class="wrap"><section class="hero" aria-label="Highlights"><div class="slides">
      ${banners.map((b, i) => `<div class="slide ${i ? '' : 'on'}" style="background:${esc(b.bg)}" ${i ? 'inert' : ''}><div class="t"><h${i ? 2 : 1}>${esc(b.title)}</h${i ? 2 : 1}><p>${esc(b.text)}</p><a class="btn ${i === 1 ? 'alt' : ''}" href="${safeUrl(b.link)}">${esc(b.button)}</a></div><img src="${safeUrl(b.image)}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></div>`).join('')}
      ${banners.length > 1 ? `<div class="arrows"><button data-sl="-1" aria-label="Previous slide">${ic('left')}</button><button data-sl="1" aria-label="Next slide">${ic('right')}</button></div>` : ''}</div>
      <a class="tile" style="background:#ffc02e" href="combos.html"><h2>Combos that cost less</h2><span>See combos ${ic('right')}</span><img src="assets/img/products/combo-travel.webp" alt=""></a>
      <a class="tile" style="background:#cfe3ff" href="shop.html?cat=lighting"><h2>Ready for lights out</h2><span>Shop lighting ${ic('right')}</span><img src="assets/img/hero-outdoor.webp" alt=""></a></section>
      <ul class="perks"><li>${ic('cash')}Cash on delivery</li><li>${ic('truck')}Delivery in and outside Dhaka</li><li>${ic('layers')}Lower prices on combos</li><li>${ic('chat')}Order on WhatsApp</li></ul>
      <section class="sec">${head('Shop by category')}<div class="cats">${CATS.map(c => `<a href="shop.html?cat=${esc(c.id)}"><i style="background:${esc(c.tint)}"><img class="${/assets\/img/.test(c.image) ? '' : 'photo'}" src="${safeUrl(c.image || 'assets/brand/icon.svg')}" alt="" loading="lazy" width="300" height="300"></i>${esc(c.name)}</a>`).join('')}</div></section></div>
      ${top ? `<section class="sec dark band"><div class="wrap">${head('Our top picks', 'The ones we would buy first.', 'shop.html')}<div class="picks"><article class="lead"><a class="pic" href="${href(top)}" tabindex="-1" aria-hidden="true" style="background:${esc(tint(top))}">${img(top)}</a><div><h3><a href="${href(top)}">${esc(top.name)}</a></h3><p>${esc(top.text)}</p><div class="pr"><b>${money(top.price)}</b>${pct(top) ? `<s>${money(top.was)}</s><em>Save ${money(top.was - top.price)}</em>` : ''}</div><button class="btn" data-add="${esc(top.id)}">${ic('cart')}${top.options?.length ? 'Choose options' : 'Add to cart'}</button></div></article>${rest.map(card).join('')}</div></div></section>` : ''}
      ${fresh.length ? `<section class="sec wrap">${head('New arrivals', '', 'shop.html?sort=new')}<div class="rail" tabindex="0" role="region" aria-label="New arrivals">${fresh.slice(0, 12).map(card).join('')}</div></section>` : ''}
      ${combos.length ? `<section class="sec butter band"><div class="wrap">${head('Buy together, pay less', '', 'combos.html')}<div class="grid">${combos.slice(0, 4).map(card).join('')}</div></div></section>` : ''}
      ${rows.length ? `<section class="sec wrap">${head('Browse the shelves', '', 'shop.html')}<div class="pills">${rows.map((c, i) => `<button data-shelf="${esc(c.id)}" aria-pressed="${!i}">${esc(c.name)}</button>`).join('')}</div><div class="grid" id="shelf"></div></section>` : ''}`;
    const shelf = id => { $('#shelf').innerHTML = goods.filter(p => p.category === id).slice(0, 8).map(card).join(''); $$('[data-shelf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.shelf === id)); };
    if (rows.length) shelf(rows[0].id);
    $$('[data-shelf]').forEach(b => b.onclick = () => shelf(b.dataset.shelf));
    let at = 0; $$('[data-sl]').forEach(b => b.onclick = () => { const s = $$('.slide'); at = (at + +b.dataset.sl + s.length) % s.length; s.forEach((e, i) => { e.classList.toggle('on', i === at); e.inert = i !== at; }); });
  },
  shop() {
    const f = { cat: Q.get('cat') || '', q: (Q.get('q') || '').trim(), sort: Q.get('sort') || 'pick', max: 0, stock: false }, top = Math.max(100, Math.ceil(Math.max(0, ...ALL.map(p => p.price)) / 100) * 100); let show = 24;
    const pool = f.q ? ALL : goods;
    main.innerHTML = `<div class="wrap"><div class="phead"><h1 id="st"></h1></div><div class="shop"><aside class="filters" id="filters" aria-label="Filters"><h2>Filters</h2><fieldset><legend>Category</legend><label><input type="radio" name="cat" value="" ${f.cat ? '' : 'checked'}>All<span>${pool.length}</span></label>${CATS.map(c => `<label><input type="radio" name="cat" value="${esc(c.id)}" ${f.cat === c.id ? 'checked' : ''}>${esc(c.name)}<span>${pool.filter(p => p.category === c.id).length}</span></label>`).join('')}</fieldset>
      <fieldset><legend>Highest price: <output id="mx">${money(top)}</output></legend><input type="range" id="max" min="100" max="${top}" step="50" value="${top}" aria-label="Highest price"></fieldset><label><input type="checkbox" id="stock">In stock only</label></aside>
      <div><div class="bar"><button class="btn alt filt-b" aria-expanded="false" aria-controls="filters">${ic('filter')}Filters</button><p id="cnt" role="status"></p><select id="sort" aria-label="Sort by"><option value="pick">Our picks first</option><option value="new">Newest first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="off">Biggest saving</option></select></div><div id="res"></div></div></div></div>`;
    const draw = () => {
      const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
      const r = pool.filter(p => (!f.cat || p.category === f.cat) && (!f.max || p.price <= f.max) && (!f.stock || p.stock) && words.every(w => [p.name, p.text, cat(p.category)?.name, ...(p.features || [])].join(' ').toLowerCase().includes(w)));
      ({ low: () => r.sort((a, b) => a.price - b.price), high: () => r.sort((a, b) => b.price - a.price), new: () => r.sort((a, b) => b.isNew - a.isNew), off: () => r.sort((a, b) => pct(b) - pct(a)), pick: () => r.sort((a, b) => (a.featured || 99) - (b.featured || 99)) }[f.sort] || (() => {}))();
      $('#st').textContent = f.q ? `Results for “${f.q}”` : cat(f.cat)?.name || 'Shop everything';
      document.title = `${$('#st').textContent} | ${S.name}`;
      $('#cnt').textContent = `${r.length} ${r.length === 1 ? 'product' : 'products'}`;
      $('#res').innerHTML = r.length ? `<div class="grid">${r.slice(0, show).map(card).join('')}</div>${r.length > show ? '<p style="text-align:center;margin-top:28px"><button class="btn alt" id="more">Show more</button></p>' : ''}` : empty('Nothing matches', 'Try a different word, or widen the filters.', 'shop.html', 'See all products');
      if ($('#more')) $('#more').onclick = () => { show += 24; draw(); };
    };
    $('#sort').value = f.sort; $('#sort').onchange = e => { f.sort = e.target.value; draw(); };
    $$('[name=cat]').forEach(r => r.onchange = () => { f.cat = r.value; const u = new URL(location); f.cat ? u.searchParams.set('cat', f.cat) : u.searchParams.delete('cat'); try { history.replaceState(0, '', u); } catch { /* file:// */ } $$('.nav a').forEach(a => a.getAttribute('href') === 'shop.html?cat=' + f.cat ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); draw(); });
    $('#max').oninput = e => { f.max = +e.target.value === top ? 0 : +e.target.value; $('#mx').textContent = money(e.target.value); draw(); };
    $('#stock').onchange = e => { f.stock = e.target.checked; draw(); };
    $('.filt-b').onclick = e => e.currentTarget.setAttribute('aria-expanded', $('.filters').classList.toggle('on'));
    draw();
  },
  product() {
    const p = byId(Q.get('id'));
    if (!p) return main.innerHTML = empty('We can’t find that product', 'It may have sold out or moved.');
    document.title = `${p.name} | ${S.name}`; $('meta[name=description]').content = p.text || p.name;
    const c = cat(p.category), parts = (p.items || []).map(byId).filter(Boolean), specs = Object.entries(p.specs || {}), like = (isCombo(p) ? combos : goods.filter(x => x.category === p.category)).filter(x => x !== p), more = like.length ? like : goods.filter(x => x.featured && x !== p);
    main.innerHTML = `<div class="wrap">${isCombo(p) ? crumb(['Combos', 'combos.html'], [p.name]) : crumb(...(c ? [[c.name, 'shop.html?cat=' + c.id]] : []), [p.name])}<div class="prod"><div class="gal"><div class="pic" style="background:${esc(tint(p))}">${img(p, 1).replace('alt=""', `alt="${esc(p.name)}"`)}${pct(p) ? `<span class="off">${pct(p)}% off</span>` : ''}<button class="fav" data-fav="${esc(p.id)}" aria-pressed="false" aria-label="Save ${esc(p.name)}">${ic('heart')}</button></div>
      ${p.images?.length > 1 ? `<div class="th">${p.images.map((s, i) => `<button aria-pressed="${!i}" data-th="${i}" aria-label="Photo ${i + 1}"><img src="${safeUrl(s)}" alt=""></button>`).join('')}</div>` : ''}</div>
      <form class="info">${c ? `<a class="cat" href="shop.html?cat=${esc(c.id)}">${esc(c.name)}</a>` : ''}<h1>${esc(p.name)}</h1><div class="big"><b>${money(p.price)}</b>${pct(p) ? `<s>${money(p.was)}</s><em>You save ${money(p.was - p.price)}</em>` : ''}</div><p>${esc(p.text)}</p>
      ${parts.length ? `<div><h2 style="font-size:18px;margin-bottom:10px">In this combo</h2><ul class="incl">${parts.map(x => `<li><a href="${href(x)}"><i style="background:${esc(tint(x))}">${img(x)}</i>${esc(x.name)}<b>${money(x.price)}</b></a></li>`).join('')}</ul></div>` : ''}
      ${p.features?.length ? `<ul class="tick">${p.features.map(x => `<li>${ic('plus')}${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.options?.length ? `<fieldset class="opts"><legend>Choose one</legend><div>${p.options.map((o, i) => `<label><input type="radio" name="opt" value="${esc(o)}" ${i ? '' : 'checked'}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>` : ''}
      ${p.stock ? `<div class="row"><div class="qty"><button type="button" data-q="-1" aria-label="One less">${ic('minus')}</button><output id="qty">1</output><button type="button" data-q="1" aria-label="One more">${ic('plus')}</button></div><button class="btn alt" name="go" value="add">${ic('cart')}Add to cart</button><button class="btn" name="go" value="buy">Buy now</button></div>` : '<p class="note">Sold out right now.</p>'}
      <div class="dl">${ic('truck')}<div><b>Delivery</b><span>${deliveryLine}</span></div></div></form></div>
      ${specs.length ? `<section class="sec"><h2>Specifications</h2><table class="spec">${specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></section>` : ''}
      ${more.length ? `<section class="sec">${head(isCombo(p) ? 'Other combos' : 'You might also like')}<div class="grid">${more.slice(0, 4).map(card).join('')}</div></section>` : ''}</div>`;
    let q = 1; $$('[data-q]').forEach(b => b.onclick = () => { q = Math.min(99, Math.max(1, q + +b.dataset.q)); $('#qty').textContent = q; });
    $$('[data-th]').forEach(b => b.onclick = () => { $('.gal .pic img').src = p.images[b.dataset.th]; $$('[data-th]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('.info').onsubmit = e => { e.preventDefault(); add(p.id, $('[name=opt]:checked')?.value || '', q); e.submitter?.value === 'buy' ? location.href = 'checkout.html' : open('cart'); };
    const ld = document.createElement('script'); ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.text, image: (p.images || []).map(i => new URL(i, location.href).href), offers: { '@type': 'Offer', price: p.price, priceCurrency: 'BDT', availability: 'https://schema.org/' + (p.stock ? 'InStock' : 'OutOfStock') } });
    if (!p.sample) document.head.append(ld);
  },
  combos() { main.innerHTML = `<div class="wrap"><div class="phead"><h1>Combo deals</h1><p>Things that work well together, for less than buying them one by one.</p></div>${combos.length ? `<div class="grid">${combos.map(card).join('')}</div>` : empty('No combos right now', 'New ones will show up here.')}</div>`; },
  flash() {
    main.innerHTML = `<div class="wrap">${flash.length ? `<div class="phead"><h1>Flash sale</h1><p>${S.flashEnds ? `Ends ${new Date(S.flashEnds).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Lower prices on selected products.'}</p></div><div class="grid">${flash.map(card).join('')}</div>` : empty('No flash sale right now', 'Everything else is still in the shop.')}</div>`;
  },
  wishlist() { main.innerHTML = `<div class="wrap">${saved.length ? `<div class="phead"><h1>Saved items</h1><p>Kept on this device.</p></div><div class="grid">${saved.map(byId).map(card).join('')}</div>` : empty('Nothing saved yet', 'Tap the heart on any product to keep it here.')}</div>`; },
  checkout() {
    if (!cart.length) return main.innerHTML = empty('Your cart is empty', 'Add something first, then come back to check out.');
    const me = load('me', {});
    main.innerHTML = `<div class="wrap"><div class="phead"><h1>Checkout</h1></div><div class="two"><form class="box f" id="co" novalidate><h2 style="margin:0">Where should it go?</h2>
      <label for="c-name">Full name<input id="c-name" name="name" autocomplete="name" required value="${esc(me.name)}"></label>
      <label for="c-phone">Mobile number<input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" required value="${esc(me.phone)}"></label>
      <label for="c-addr">Full address<textarea id="c-addr" name="address" autocomplete="street-address" placeholder="House, road, area, district" required>${esc(me.address)}</textarea></label>
      <fieldset><legend>Delivery area</legend><label class="ch"><input type="radio" name="area" value="inside" checked>Inside Dhaka<b>${money(fee('inside'))}</b></label><label class="ch"><input type="radio" name="area" value="outside">Outside Dhaka<b>${money(fee('outside'))}</b></label></fieldset>
      <fieldset><legend>Payment</legend><label class="ch"><input type="radio" name="pay" checked>Cash on delivery</label></fieldset>
      <label for="c-note">Note (optional)<textarea id="c-note" name="note" style="min-height:76px"></textarea></label><p class="err" role="alert"></p><button class="btn full">Continue to send order</button><small>Your order goes to us as a WhatsApp message. You can read it before you send it.</small></form><aside class="box" id="sumry"></aside></div></div>`;
    drawSummary(); $$('[name=area]').forEach(r => r.onchange = drawSummary);
    $('#co').onsubmit = e => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), er = $('.err');
      for (const k in d) d[k] = String(d[k]).trim();
      const bad = !d.name ? ['name', 'Enter your name.'] : !/^(\+?88)?01[3-9]\d{8}$/.test(d.phone.replace(/[\s-]/g, '')) ? ['phone', 'Enter an 11-digit mobile number starting with 01.'] : d.address.length < 8 ? ['address', 'Enter your full address, including the area and district.'] : 0;
      if (bad) { er.textContent = bad[1]; $(`[name=${bad[0]}]`).focus(); return; }
      if (!cart.length) return;
      const no = 'TP' + Date.now().toString(36).toUpperCase().slice(-6), del = fee(d.area), total = subtotal() + del;
      const lines = cart.map(l => ({ name: byId(l.id).name, opt: l.opt, qty: l.qty, sum: byId(l.id).price * l.qty }));
      const text = [`New order ${no}`, '', ...lines.map(l => `${l.qty} x ${l.name}${l.opt ? ` (${l.opt})` : ''}: ${money(l.sum)}`), '', `Delivery (${d.area} Dhaka): ${money(del)}`, `Total: ${money(total)}`, 'Payment: cash on delivery', '', d.name, d.phone, d.address, ...(d.note ? [`Note: ${d.note}`] : [])].join('\n');
      const orders = load('orders', []); orders.unshift({ no, at: Date.now(), lines, total, text }); save('orders', orders.slice(0, 30)); save('me', { name: d.name, phone: d.phone, address: d.address });
      cart = []; save('cart', cart); location.href = 'track-order.html?no=' + no;
    };
  },
  orders() {
    const orders = load('orders', []), now = orders.find(o => o.no === Q.get('no'));
    const block = o => `<article class="box" style="margin-top:16px"><h2>Order ${esc(o.no)}</h2><p>${new Date(o.at).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</p>${o.lines.map(l => `<div class="sum"><span>${l.qty} × ${esc(l.name)}${l.opt ? ` (${esc(l.opt)})` : ''}</span><span>${money(l.sum)}</span></div>`).join('')}<div class="sum tot"><span>Total with delivery</span><span>${money(o.total)}</span></div>${o === now ? '' : S.whatsapp ? `<a class="btn alt" target="_blank" rel="noopener" href="${wa(`Hi, where is my order ${o.no}?`)}">Ask about this order</a>` : ''}</article>`;
    main.innerHTML = `<div class="wrap" style="max-width:760px">${now ? `<div class="phead"><h1>One step left: send your order</h1><p>${S.whatsapp ? 'Send the message on WhatsApp and we will confirm it there.' : 'This shop has not added its WhatsApp number yet, so the order cannot be sent. You can copy the details below.'}</p></div><div class="row">${S.whatsapp ? `<a class="btn" target="_blank" rel="noopener" href="${wa(now.text)}">${ic('chat')}Send on WhatsApp</a>` : ''}<button class="btn alt" id="cp">Copy order details</button></div>${block(now)}` : `<div class="phead"><h1>Your orders</h1><p>Orders started on this device. We confirm and update each one on WhatsApp.</p></div>${orders.length ? orders.map(block).join('') : empty('No orders on this device', 'If you ordered on another phone or computer, message us with your order number.', 'contact.html', 'Contact us')}`}</div>`;
    if (now) $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(now.text); toast('Order details copied'); } catch { toast('Could not copy. Select the text instead.'); } };
  },
  contact() {
    const w = [S.phone && ['phone', 'Call', `<a href="tel:${esc(S.phone)}">${esc(S.phone)}</a>`], S.whatsapp && ['chat', 'WhatsApp', `<a href="${wa(`Hi ${S.name}, `)}" target="_blank" rel="noopener">Start a chat</a>`], S.email && ['mail', 'Email', `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`], S.address && ['pin', 'Visit', esc(S.address)]].filter(Boolean);
    main.innerHTML = `<div class="wrap"><div class="phead"><h1>Contact us</h1><p>Questions about a product, an order or a return? Send us a message.</p></div><div class="two">${S.whatsapp || S.email ? `<form class="box f" id="ct"><label for="m-name">Your name<input id="m-name" name="name" autocomplete="name" required></label><label for="m-msg">Message<textarea id="m-msg" name="msg" required></textarea></label><button class="btn">${S.whatsapp ? 'Continue on WhatsApp' : 'Continue in email'}</button></form>` : '<p class="note">Contact details will be added before the shop opens.</p>'}<ul class="ways">${w.map(([i, t, h]) => `<li>${ic(i)}<div><b>${t}</b><br>${h}</div></li>`).join('')}</ul></div></div>`;
    if ($('#ct')) $('#ct').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target), t = `${d.get('msg')}\n\n${d.get('name')}`; S.whatsapp ? window.open(wa(t), '_blank', 'noopener') : location.href = `mailto:${S.email}?body=${encodeURIComponent(t)}`; };
  },
  about() { prose(`About ${esc(S.name)}`, `<p>${esc(S.name)} is an online gadget shop. We stock the small tech people use every day: audio, chargers, power banks, lights, fans and accessories.</p><h2>Why the plus?</h2><p>A T with one more piece on top becomes a plus. That is how we choose products too: each one should add something useful to your day.</p><h2>How buying works</h2><ul><li>Add what you like to your cart.</li><li>Tell us where to deliver it.</li><li>Send the order on WhatsApp and pay in cash when it arrives.</li></ul>`); },
  delivery() { prose('Delivery', `<p>${deliveryLine}.</p><p>We confirm every order on WhatsApp before sending it, and tell you the expected delivery day then.</p><h2>When your parcel arrives</h2><p>Check that the parcel is sealed and matches your order before you pay. If something looks wrong, message us with a photo.</p>`); },
  returns() { prose('Returns', `<p>If an item arrives damaged, faulty or different from what you ordered, message us with your order number and a photo.</p><h2>What to keep</h2><p>Please keep the box, accessories and any papers that came with it until the problem is sorted out.</p><p>We will tell you how to send it back and whether you will get a replacement or a refund.</p>`); },
  privacy() { prose('Privacy', `<p>Your cart, saved items, orders and delivery details are stored in your own browser. This website does not send them to a server.</p><h2>When you order</h2><p>Your name, number, address and order are put into a WhatsApp message. We receive them only when you press send, and use them to deliver your order.</p><h2>Other services</h2><p>Fonts load from Google Fonts. WhatsApp handles messages under its own privacy policy.</p><h2>Remove your details</h2><p>Clearing this site’s data in your browser removes everything stored here.</p>`); },
  terms() { prose('Terms', `<p>Sending an order is a request to buy. It is accepted once we confirm it on WhatsApp.</p><h2>Prices and stock</h2><p>We may need to correct a price or cancel an item that has sold out. If so, we will tell you before anything is sent.</p><h2>Payment</h2><p>You pay in cash when your order is delivered.</p>`); },
  404() { main.innerHTML = empty('This page doesn’t exist', 'The link may be old or mistyped.', 'index.html', 'Go to the home page'); }
};
function drawSummary() {
  const e = $('#sumry'); if (!e) return; if (!cart.length) return V.checkout();
  const del = fee($('[name=area]:checked').value);
  e.innerHTML = `<h2>Your order</h2>${cart.map(l => `<div class="sum"><span>${l.qty} × ${esc(byId(l.id).name)}${l.opt ? ` (${esc(l.opt)})` : ''}</span><span>${money(byId(l.id).price * l.qty)}</span></div>`).join('')}<hr style="border:0;border-top:1.5px solid var(--line);margin:14px 0"><div class="sum"><span>Delivery</span><span>${del ? money(del) : 'Free'}</span></div><div class="sum tot"><span>Total</span><span>${money(subtotal() + del)}</span></div><button class="btn alt full" data-open="cart">Edit cart</button>`;
}
V[page](); sync();
})();
