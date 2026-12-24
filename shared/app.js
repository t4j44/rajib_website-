/* Shop engine shared by both sites. The look comes from each site's theme.js and style.css. */
(() => {
const { settings: S, categories: CATS, products: ALL } = JSON.parse(document.getElementById('store').textContent), banners = S.banners;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^(https?:|tel:|mailto:|[\w./?=&%#-]+$)/i.test(u || '') && !/^\s*javascript:/i.test(u) ? esc(u) : '#';
const money = n => S.currency + Number(n || 0).toLocaleString('en-US');
const Q = new URLSearchParams(location.search), page = document.body.dataset.page;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('shop.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('shop.' + k, JSON.stringify(v)); } catch { /* private mode */ } };

const byId = id => ALL.find(p => p.id === id), cat = id => CATS.find(c => c.id === id);
const isCombo = p => p.items?.length > 0;
const goods = ALL.filter(p => !isCombo(p)), combos = ALL.filter(isCombo);
const flash = ALL.filter(p => p.flash);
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
/* cart and saved items */
let cart = load('cart', []).filter(l => { const p = byId(l.id); return p && l.qty > 0 && (p.options.length ? p.options.includes(l.opt) : !l.opt); }), saved = load('saved', []).filter(byId);
const count = () => cart.reduce((n, l) => n + l.qty, 0), subtotal = () => cart.reduce((n, l) => n + l.qty * byId(l.id).price, 0);
const fee = area => S.freeDeliveryOver && subtotal() >= S.freeDeliveryOver ? 0 : area === 'inside' ? S.deliveryInside : S.deliveryOutside;
function add(id, opt = '', qty = 1) {
  const l = cart.find(l => l.id === id && l.opt === opt);
  const max = maxOf(byId(id)), had = cart.filter(x => x.id === id && x !== l).reduce((n, x) => n + x.qty, 0), want = (l?.qty || 0) + qty, n = Math.max(0, Math.min(max - had, want));
  if (n < want) toast(n || had ? `Only ${max} available` : 'Sold out');
  if (!n) return; l ? l.qty = n : cart.push({ id, opt, qty: n });
  sync();
}
const maxOf = p => Math.min(20, p.stock ? p.left ?? 20 : 0);
function sync() {
  save('cart', cart); save('saved', saved);
  $$('.n-cart').forEach(e => e.textContent = count() || ''); $$('.n-saved').forEach(e => e.textContent = saved.length || '');
  $$('.fav').forEach(b => b.setAttribute('aria-pressed', saved.includes(b.dataset.fav)));
  drawCart(); if (page === 'checkout') drawSummary();
}
function toast(t) { const e = $('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2400); }

/* shared pieces */
const tint = p => cat(p.category)?.tint || T.tint || '#dbe8ff';
const img = (p, eager) => `<img src="${safeUrl(p.images?.[0] || '/brand/icon.svg')}" alt="" class="${p.cutout || !p.images?.length ? 'cut' : ''}" ${eager ? '' : 'loading="lazy"'} width="600" height="600">`;
const href = p => `/product/${encodeURIComponent(p.id)}`;
const pct = p => p.was > p.price ? Math.round((1 - p.price / p.was) * 100) : 0;
const head = (t, sub, link, label = 'View all') => `<div class="sh"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${link ? `<a class="more" href="${link}">${label} ${ic('right')}</a>` : ''}</div>`;
const empty = (t, sub, link = '/shop', label = 'Browse products') => `<div class="empty">${T.mark()}<h2>${t}</h2><p>${sub}</p><a class="btn" href="${link}">${label}</a></div>`;
const main = $('#main');

/* frame */
const navOn = Q.get('cat'), socials = ['facebook', 'instagram', 'youtube'].filter(k => S[k]);
const pid = page === 'product' ? decodeURIComponent(location.pathname.split('/')[2] || '') : '';
const H = { S, CATS, ALL, goods, combos, flash, banners, esc, safeUrl, money, ic, img, tint, href, pct, head, page, navOn, socials, wa, byId, cat, isCombo, q: Q.get('q') || '', saved: id => saved.includes(id) };
const T = window.THEME(H), card = T.card;
$('#header').innerHTML = T.header();
$('#footer').innerHTML = T.footer();

document.body.insertAdjacentHTML('beforeend', `<div class="shade"></div>
<aside class="drawer left" id="d-menu" role="dialog" aria-modal="true" aria-label="Menu" inert><div class="dh"><h2>Menu</h2><button class="ic" data-close aria-label="Close menu">${ic('x')}</button></div><nav class="db"><a href="/shop">All products</a><a href="/flash-sale">Flash sale</a><a href="/combos">Combo deals</a>${CATS.map(c => `<a href="/shop?cat=${esc(c.id)}">${esc(c.name)}</a>`).join('')}<a href="/track">Track your order</a><a href="/contact">Contact</a></nav></aside>
<aside class="drawer" id="d-cart" role="dialog" aria-modal="true" aria-label="Cart" inert></aside><div class="toast" role="status"></div>
<nav class="tabs" aria-label="Quick links"><a href="/" ${page === 'home' ? 'aria-current="page"' : ''}>${ic('home')}Home</a><a href="/shop" ${page === 'shop' ? 'aria-current="page"' : ''}>${ic('shop')}Shop</a><button data-open="cart"><u>${ic('cart')}<span class="n n-cart"></span></u>Cart</button><a href="/saved" ${page === 'wishlist' ? 'aria-current="page"' : ''}><u>${ic('heart')}<span class="n n-saved"></span></u>Saved</a></nav>
${S.whatsapp && page !== 'checkout' ? `<a class="wa" href="${wa(`Hi ${S.name}, I have a question.`)}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${ic('chat')}<span>WhatsApp us</span></a>` : ''}`);

const line = l => { const p = byId(l.id), k = `data-id="${esc(l.id)}" data-opt="${esc(l.opt)}"`; return `<li class="line"><i style="background:${esc(tint(p))}">${img(p)}</i><a href="${href(p)}">${esc(p.name)}${l.opt ? `<small>${esc(l.opt)}</small>` : ''}</a><b>${money(p.price * l.qty)}</b>
<div class="qty"><button data-step="-1" ${k} aria-label="One less">${ic('minus')}</button><output>${l.qty}</output><button data-step="1" ${k} aria-label="One more">${ic('plus')}</button></div><button class="rm" data-step="-999" ${k} aria-label="Remove ${esc(p.name)}">${ic('bin')}</button></li>`; };
function drawCart() {
  $('#d-cart').innerHTML = `<div class="dh"><h2>Your cart</h2><button class="ic" data-close aria-label="Close cart">${ic('x')}</button></div>` + (cart.length
    ? `<ul class="db">${cart.map(line).join('')}</ul><div class="df"><div class="sum tot"><span>Subtotal</span><span>${money(subtotal())}</span></div><a class="btn full" href="/checkout">Checkout</a></div>`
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
  else if (b = t('[data-step]')) { const l = cart.find(l => l.id === b.dataset.id && l.opt === b.dataset.opt), key = `[data-step="${b.dataset.step}"][data-id="${CSS.escape(b.dataset.id)}"]`; const lim = maxOf(byId(l.id)) - cart.filter(x => x.id === l.id && x !== l).reduce((n, x) => n + x.qty, 0); if (+b.dataset.step > 0 && l.qty >= lim) toast('That is all we have'); l.qty = Math.min(lim, l.qty + +b.dataset.step); if (l.qty < 1) cart = cart.filter(x => x !== l); sync(); ($('#d-cart ' + key) || $('#d-cart [data-close]')).focus(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') close();
  const d = $('.drawer.on'); if (e.key !== 'Tab' || !d) return;
  const f = $$('a,button', d), a = f[0], z = f.at(-1);
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});

async function post(url, data) {
  let r, j = {};
  try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }); } catch { throw Error('No connection. Check your internet and try again.'); }
  try { j = await r.json(); } catch { /* not json */ }
  if (!r.ok) throw Object.assign(Error(j.error || 'Something went wrong. Please try again.'), j);
  return j;
}
const deliveryLine = `${money(S.deliveryInside)} inside Dhaka, ${money(S.deliveryOutside)} outside Dhaka${S.freeDeliveryOver ? `. Free over ${money(S.freeDeliveryOver)}` : ''}`;
const crumb = (...a) => `<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a>${a.map(([t, h]) => `<span aria-hidden="true">/</span>${h ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}`).join('')}</nav>`;
const prose = (t, html) => main.innerHTML = `<div class="wrap prose"><div class="phead"><h1>${t}</h1></div>${html}</div>`;

// Page text is plain writing from the admin: blank line = new paragraph, "## " = heading, "- " = list item.
const text = (k, title) => prose(esc(title), (k === 'delivery' ? `<p><b>${deliveryLine}.</b></p>` : '') + String(S.pages[k] || '').split(/\n\s*\n/).map(b => /^## /.test(b) ? `<h2>${esc(b.slice(3))}</h2>` : /^- /.test(b) ? `<ul>${b.split('\n').map(l => `<li>${esc(l.replace(/^- /, ''))}</li>`).join('')}</ul>` : b.trim() ? `<p>${esc(b)}</p>` : '').join(''));

const V = {
  home() { main.innerHTML = T.home(); T.wire?.(main); },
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
      $('#res').innerHTML = r.length ? `<div class="grid">${r.slice(0, show).map(card).join('')}</div>${r.length > show ? '<p style="text-align:center;margin-top:28px"><button class="btn alt" id="more">Show more</button></p>' : ''}` : empty('Nothing matches', 'Try a different word, or widen the filters.', '/shop', 'See all products');
      if ($('#more')) $('#more').onclick = () => { show += 24; draw(); };
    };
    $('#sort').value = f.sort; $('#sort').onchange = e => { f.sort = e.target.value; draw(); };
    $$('[name=cat]').forEach(r => r.onchange = () => { f.cat = r.value; const u = new URL(location); f.cat ? u.searchParams.set('cat', f.cat) : u.searchParams.delete('cat'); try { history.replaceState(0, '', u); } catch { /* file:// */ } $$('.nav a').forEach(a => a.getAttribute('href') === '/shop?cat=' + f.cat ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); draw(); });
    $('#max').oninput = e => { f.max = +e.target.value === top ? 0 : +e.target.value; $('#mx').textContent = money(e.target.value); draw(); };
    $('#stock').onchange = e => { f.stock = e.target.checked; draw(); };
    $('.filt-b').onclick = e => e.currentTarget.setAttribute('aria-expanded', $('.filters').classList.toggle('on'));
    draw();
  },
  product() {
    const p = byId(pid);
    if (!p) return main.innerHTML = empty('We can’t find that product', 'It may have sold out or moved.');
        const c = cat(p.category), parts = (p.items || []).map(byId).filter(Boolean), specs = Object.entries(p.specs || {}), like = (isCombo(p) ? combos : goods.filter(x => x.category === p.category)).filter(x => x !== p), more = like.length ? like : goods.filter(x => x.featured && x !== p);
    main.innerHTML = `<div class="wrap">${isCombo(p) ? crumb(['Combos', '/combos'], [p.name]) : crumb(...(c ? [[c.name, '/shop?cat=' + c.id]] : []), [p.name])}<div class="prod"><div class="gal"><div class="pic" style="background:${esc(tint(p))}">${img(p, 1).replace('alt=""', `alt="${esc(p.name)}"`)}${pct(p) ? `<span class="off">${pct(p)}% off</span>` : ''}<button class="fav" data-fav="${esc(p.id)}" aria-pressed="false" aria-label="Save ${esc(p.name)}">${ic('heart')}</button></div>
      ${p.images?.length > 1 ? `<div class="th">${p.images.map((s, i) => `<button aria-pressed="${!i}" data-th="${i}" aria-label="Photo ${i + 1}"><img src="${safeUrl(s)}" alt=""></button>`).join('')}</div>` : ''}</div>
      <form class="info">${c ? `<a class="cat" href="/shop?cat=${esc(c.id)}">${esc(c.name)}</a>` : ''}<h1>${esc(p.name)}</h1><div class="big"><b>${money(p.price)}</b>${pct(p) ? `<s>${money(p.was)}</s><em>You save ${money(p.was - p.price)}</em>` : ''}</div><p>${esc(p.text)}</p>
      ${parts.length ? `<div><h2 style="font-size:18px;margin-bottom:10px">In this combo</h2><ul class="incl">${parts.map(x => `<li><a href="${href(x)}"><i style="background:${esc(tint(x))}">${img(x)}</i>${esc(x.name)}<b>${money(x.price)}</b></a></li>`).join('')}</ul></div>` : ''}
      ${p.features?.length ? `<ul class="tick">${p.features.map(x => `<li>${ic('plus')}${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.options?.length ? `<fieldset class="opts"><legend>Choose one</legend><div>${p.options.map((o, i) => `<label><input type="radio" name="opt" value="${esc(o)}" ${i ? '' : 'checked'}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>` : ''}
      ${p.left && p.stock ? `<p class="few">Only ${p.left} left</p>` : ''}${p.stock ? `<div class="row"><div class="qty"><button type="button" data-q="-1" aria-label="One less">${ic('minus')}</button><output id="qty">1</output><button type="button" data-q="1" aria-label="One more">${ic('plus')}</button></div><button class="btn alt" name="go" value="add">${ic('cart')}Add to cart</button><button class="btn" name="go" value="buy">Buy now</button></div>` : '<p class="note">Sold out right now.</p>'}
      <div class="dl">${ic('truck')}<div><b>Delivery</b><span>${deliveryLine}</span></div></div></form></div>
      ${specs.length ? `<section class="sec"><h2>Specifications</h2><table class="spec">${specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></section>` : ''}
      ${more.length ? `<section class="sec">${head(isCombo(p) ? 'Other combos' : 'You might also like')}<div class="grid">${more.slice(0, 4).map(card).join('')}</div></section>` : ''}</div>`;
    let q = 1; $$('[data-q]').forEach(b => b.onclick = () => { q = Math.min(maxOf(p), Math.max(1, q + +b.dataset.q)); $('#qty').textContent = q; });
    $$('[data-th]').forEach(b => b.onclick = () => { $('.gal .pic img').src = p.images[b.dataset.th]; $$('[data-th]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('.info').onsubmit = e => { e.preventDefault(); add(p.id, $('[name=opt]:checked')?.value || '', q); e.submitter?.value === 'buy' ? location.href = '/checkout' : open('cart'); };
  },
  combos() { main.innerHTML = `<div class="wrap"><div class="phead"><h1>Combo deals</h1><p>Things that work well together, for less than buying them one by one.</p></div>${combos.length ? `<div class="grid">${combos.map(card).join('')}</div>` : empty('No combos right now', 'New ones will show up here.')}</div>`; },
  flash() {
    main.innerHTML = `<div class="wrap">${flash.length ? `<div class="phead"><h1>Flash sale</h1><p>${S.flashEnds && new Date(S.flashEnds) > new Date() ? `Ends ${new Date(S.flashEnds).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Lower prices on selected products.'}</p></div><div class="grid">${flash.map(card).join('')}</div>` : empty('No flash sale right now', 'Everything else is still in the shop.')}</div>`;
  },
  wishlist() { main.innerHTML = `<div class="wrap">${saved.length ? `<div class="phead"><h1>Saved items</h1><p>Kept on this device.</p></div><div class="grid">${saved.map(byId).map(card).join('')}</div>` : empty('Nothing saved yet', 'Tap the heart on any product to keep it here.')}</div>`; },
  checkout() {
    if (!cart.length) return main.innerHTML = empty('Your cart is empty', 'Add something first, then come back to check out.');
    const me = load('me', {});
    main.innerHTML = `<div class="wrap"><div class="phead"><h1>Checkout</h1></div><div class="two"><form class="box f" id="co" novalidate><h2 style="margin:0">Where should it go?</h2>${S.open ? '' : '<p class="note">We are not taking orders yet. You can look around, but orders open soon.</p>'}<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="sr">
      <label for="c-name">Full name<input id="c-name" name="name" autocomplete="name" required value="${esc(me.name)}"></label>
      <label for="c-phone">Mobile number<input id="c-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" required value="${esc(me.phone)}"></label>
      <label for="c-addr">Full address<textarea id="c-addr" name="address" autocomplete="street-address" placeholder="House, road, area, district" required>${esc(me.address)}</textarea></label>
      <fieldset><legend>Delivery area</legend><label class="ch"><input type="radio" name="area" value="inside" checked>Inside Dhaka<b>${money(fee('inside'))}</b></label><label class="ch"><input type="radio" name="area" value="outside">Outside Dhaka<b>${money(fee('outside'))}</b></label></fieldset>
      <fieldset><legend>Payment</legend><label class="ch"><input type="radio" name="pay" checked>Cash on delivery</label></fieldset>
      <label for="c-note">Note (optional)<textarea id="c-note" name="note" style="min-height:76px"></textarea></label><p class="err" role="alert"></p><button class="btn full">Place order</button><small>You pay in cash when it arrives. We call to confirm before sending.</small></form><aside class="box" id="sumry"></aside></div></div>`;
    drawSummary(); $$('[name=area]').forEach(r => r.onchange = drawSummary);
    // The same key is reused on a retry, so a double tap can never create two orders.
    const key = load('key', '') || (crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16))); save('key', key);
    $('#co').onsubmit = async e => {
      e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), er = $('.err', f), b = $('button.full', f);
      for (const k in d) d[k] = String(d[k]).trim();
      const bad = !d.name ? ['name', 'Enter your name.'] : !/^(\+?88)?01[3-9]\d{8}$/.test(d.phone.replace(/[\s()-]/g, '')) ? ['phone', 'Enter an 11-digit mobile number starting with 01.'] : d.address.length < 8 ? ['address', 'Enter your full address, including the area and district.'] : 0;
      if (bad) { er.textContent = bad[1]; $(`[name=${bad[0]}]`, f).focus(); return; }
      if (!cart.length || b.disabled) return;
      er.textContent = ''; b.disabled = true; b.textContent = 'Placing your order…';
      try {
        const o = await post('/api/orders', { ...d, key, lines: cart, expect: subtotal() + fee(d.area) });
        save('me', { name: d.name, phone: d.phone, address: d.address }); save('key', ''); save('orders', [{ no: o.no, last4: d.phone.slice(-4) }, ...load('orders', []).filter(x => x.no !== o.no)].slice(0, 20));
        cart = []; save('cart', cart); location.href = '/track?new=1#' + o.no;
      } catch (x) {
        er.textContent = x.message; b.disabled = false; b.textContent = 'Place order';
        if (x.refresh || x.gone) er.insertAdjacentHTML('beforeend', ' <button type="button" id="rl" class="lnk">Update my cart</button>'), $('#rl').onclick = () => { if (x.gone) { cart = cart.filter(l => l.id !== x.gone); save('cart', cart); } location.reload(); };
      }
    };
  },
  orders() {
    const mine = load('orders', []).filter(o => o.last4), steps = ['new', 'confirmed', 'shipped', 'delivered'], label = { new: 'Order received', confirmed: 'Confirmed', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
    const isNew = Q.has('new');
    main.innerHTML = `<div class="wrap" style="max-width:820px"><div class="phead"><h1>${isNew ? 'Thank you. We have your order.' : 'Track your order'}</h1><p>${isNew ? 'We will call you to confirm it before sending. Please keep your order number.' : 'Enter your order number and the last 4 digits of the phone number you used.'}</p></div>
      <form class="box f trk" id="tr" ${isNew ? 'hidden' : ''}><label for="t-no">Order number<input id="t-no" name="no" inputmode="numeric" autocomplete="off" required></label><label for="t-l4">Last 4 digits of phone<input id="t-l4" name="last4" inputmode="numeric" maxlength="4" autocomplete="off" required></label><button class="btn">Track order</button><p class="err" role="alert"></p></form>
      ${mine.length && !isNew ? `<div class="pills" style="margin-top:18px">${mine.map((o, i) => `<button data-o="${i}">Order ${esc(o.no)}</button>`).join('')}</div>` : ''}<div id="or" role="status"></div></div>`;
    const when = d => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
    const show = async (no, last4) => {
      $('.err').textContent = '';
      try {
        const o = await post('/api/track', { no, last4 }), at = k => o.events.findLast(e => e.status === k)?.at, dead = ['cancelled', 'returned'].includes(o.status), n = steps.indexOf(o.status);
        $('#or').innerHTML = `<article class="box" style="margin-top:18px"><h2>Order ${esc(o.no)}</h2>${dead ? `<p class="note">${label[o.status]} on ${when(at(o.status))}</p>` : `<ol class="steps">${steps.map((k, i) => `<li class="${i <= n ? 'on' : ''}" ${i === n ? 'aria-current="step"' : ''}><b>${label[k]}</b><span>${i <= n && at(k) ? when(at(k)) : ''}</span></li>`).join('')}</ol>`}
          ${o.items.map(l => `<div class="sum"><span>${l.qty} × ${esc(l.name)}${l.opt ? ` (${esc(l.opt)})` : ''}</span><span>${money(l.price * l.qty)}</span></div>`).join('')}<div class="sum"><span>Delivery</span><span>${o.delivery ? money(o.delivery) : 'Free'}</span></div><div class="sum tot"><span>To pay on delivery</span><span>${money(o.total)}</span></div>
          <div class="row">${S.whatsapp ? `<a class="btn alt" target="_blank" rel="noopener" href="${wa(`Hi, this is about my order ${o.no}.`)}">${ic('chat')}Message us about it</a>` : ''}<a class="btn alt" href="/shop">Keep shopping</a></div></article>`;
      } catch (x) { $('#tr').hidden = false; $('.err').textContent = x.message; }
    };
    $('#tr').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); show(d.get('no').trim(), d.get('last4').trim()); };
    $$('[data-o]').forEach(b => b.onclick = () => show(mine[b.dataset.o].no, mine[b.dataset.o].last4));
    if (isNew) { const o = mine.find(o => o.no === location.hash.slice(1)); o ? show(o.no, o.last4) : $('#tr').hidden = false; }
  },
  contact() {
    const w = [S.phone && ['phone', 'Call', `<a href="tel:${esc(S.phone)}">${esc(S.phone)}</a>`], S.whatsapp && ['chat', 'WhatsApp', `<a href="${wa(`Hi ${S.name}, `)}" target="_blank" rel="noopener">Start a chat</a>`], S.email && ['mail', 'Email', `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`], S.address && ['pin', 'Visit', esc(S.address)]].filter(Boolean);
    main.innerHTML = `<div class="wrap"><div class="phead"><h1>Contact us</h1><p>Questions about a product, an order or a return? Send us a message.</p></div><div class="two"><form class="box f" id="ct"><input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="sr"><label for="m-name">Your name<input id="m-name" name="name" autocomplete="name" required></label><label for="m-phone">Mobile number<input id="m-phone" name="phone" type="tel" autocomplete="tel" placeholder="01XXXXXXXXX" required></label><label for="m-msg">Message<textarea id="m-msg" name="body" required></textarea></label><p class="err" role="alert"></p><button class="btn">Send message</button></form><ul class="ways">${w.map(([i, t, h]) => `<li>${ic(i)}<div><b>${t}</b><br>${h}</div></li>`).join('')}</ul></div></div>`;
    $('#ct').onsubmit = async e => { e.preventDefault(); const f = e.target, b = $('.btn', f); b.disabled = true; try { await post('/api/messages', Object.fromEntries(new FormData(f))); f.innerHTML = '<h2>Message sent</h2><p>We will call or message you back.</p>'; } catch (x) { $('.err', f).textContent = x.message; b.disabled = false; } };
  },
  about() { text('about', `About ${S.name}`); }, delivery() { text('delivery', 'Delivery'); }, returns() { text('returns', 'Returns'); }, privacy() { text('privacy', 'Privacy'); }, terms() { text('terms', 'Terms'); },
  404() { main.innerHTML = empty('This page doesn’t exist', 'The link may be old or mistyped.', '/', 'Go to the home page'); }
};
function drawSummary() {
  const e = $('#sumry'); if (!e) return; if (!cart.length) return V.checkout();
  const del = fee($('[name=area]:checked').value);
  e.innerHTML = `<h2>Your order</h2>${cart.map(l => `<div class="sum"><span>${l.qty} × ${esc(byId(l.id).name)}${l.opt ? ` (${esc(l.opt)})` : ''}</span><span>${money(byId(l.id).price * l.qty)}</span></div>`).join('')}<hr style="border:0;border-top:1.5px solid var(--line);margin:14px 0"><div class="sum"><span>Delivery</span><span>${del ? money(del) : 'Free'}</span></div><div class="sum tot"><span>Total</span><span>${money(subtotal() + del)}</span></div><button class="btn alt full" data-open="cart">Edit cart</button>`;
}
V[page](); sync();
})();
