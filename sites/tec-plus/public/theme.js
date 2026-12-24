/* Tec plus look: header, footer, cards and home page. */
window.THEME = H => {
const { S, CATS, ALL, goods, combos, banners, esc, safeUrl, money, ic, img, tint, href, pct, head, page, navOn, socials } = H, Q = { get: () => H.q }, saved = { includes: H.saved };
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const mark = (t = '#16275c', p = '#e23c14') => `<svg viewBox="8 8 48 48" aria-hidden="true"><path fill="${t}" d="M8 24h48v16H40v16H24V40H8z"/><path fill="${p}" d="M24 8h16v16H24z"/></svg>`;
const card = p => `<article class="card ${p.stock ? '' : 'out'}">
  <div class="pic" style="background:${esc(tint(p))}">${img(p)}</div>${pct(p) ? `<span class="off">${pct(p)}% off</span>` : ''}
  <button class="fav" data-fav="${esc(p.id)}" aria-pressed="${saved.includes(p.id)}" aria-label="Save ${esc(p.name)}">${ic('heart')}</button>
  <div class="cb"><h3><a href="${href(p)}">${esc(p.name)}</a></h3><div class="buy"><div class="pr"><b>${money(p.price)}</b>${pct(p) ? `<s>${money(p.was)}</s><em>Save ${money(p.was - p.price)}</em>` : ''}</div>
  ${p.stock ? `<button class="add" data-add="${esc(p.id)}" aria-label="${p.options?.length ? 'Choose options for' : 'Add'} ${esc(p.name)}${p.options?.length ? '' : ' to cart'}">${ic('cart')}</button>` : '<span>Sold out</span>'}</div></div></article>`;
return {
  card, mark: () => mark('#dbe8ff'),
  header: () => `${ALL.some(p => p.sample) ? '<div class="sample">Preview shop with sample products and prices</div>' : ''}
<div class="wrap top"><button class="ic menu-b" data-open="menu" aria-label="Open menu">${ic('menu')}</button>
<a class="logo" href="/" aria-label="${esc(S.name)} home">${mark()}<span>${esc(S.name)}</span></a>
<form class="search" action="/shop" role="search"><label class="sr" for="q">Search products</label><input id="q" name="q" type="search" placeholder="Search for earbuds, chargers, fans" value="${esc(Q.get('q') || '')}">${ic('search')}</form>
<div class="acts"><a class="btn ink hide" href="/shop">${ic('shop')}Shop</a><a class="ic hide" href="/track" aria-label="Track order" title="Track order">${ic('truck')}</a>
<a class="ic" href="/saved" aria-label="Saved items" title="Saved items">${ic('heart')}<span class="n n-saved"></span></a><button class="ic" data-open="cart" aria-label="Open cart" title="Cart">${ic('cart')}<span class="n n-cart"></span></button></div></div>
<nav class="nav" aria-label="Categories"><ul class="wrap"><li><a class="hot" href="/flash-sale" ${page === 'flash' ? 'aria-current="page"' : ''}>${ic('bolt')}Flash sale</a></li><li><a href="/combos" ${page === 'combos' ? 'aria-current="page"' : ''}>Combos</a></li>
${CATS.map(c => `<li><a href="/shop?cat=${esc(c.id)}" ${navOn === c.id ? 'aria-current="page"' : ''}>${esc(c.name)}</a></li>`).join('')}</ul></nav>`,
  footer: () => `<div class="wrap"><div class="cols"><div><a class="logo" href="/">${mark('#fff', '#ff5a2e')}<span>${esc(S.name)}</span></a><p>${esc(S.tagline)}</p>
${S.phone ? `<p><a href="tel:${esc(S.phone)}">${esc(S.phone)}</a></p>` : ''}${S.email ? `<p><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` : ''}${S.address ? `<p>${esc(S.address)}</p>` : ''}</div>
<div><h2>Shop</h2><ul><li><a href="/shop">All products</a></li><li><a href="/flash-sale">Flash sale</a></li><li><a href="/combos">Combo deals</a></li><li><a href="/saved">Saved items</a></li></ul></div>
<div><h2>Help</h2><ul><li><a href="/track">Track order</a></li><li><a href="/delivery">Delivery</a></li><li><a href="/returns">Returns</a></li><li><a href="/contact">Contact</a></li></ul></div>
<div><h2>${esc(S.name)}</h2><ul><li><a href="/about">About</a></li><li><a href="/privacy">Privacy</a></li><li><a href="/terms">Terms</a></li>${socials.map(k => `<li><a href="${safeUrl(S[k])}" rel="noopener">${k[0].toUpperCase() + k.slice(1)}</a></li>`).join('')}</ul></div></div>
<div class="end">© ${new Date().getFullYear()} ${esc(S.name)}</div></div>`,
  home() {
    const picks = goods.filter(p => p.featured).sort((a, b) => a.featured - b.featured).slice(0, 4), fresh = goods.filter(p => p.isNew), [top, ...rest] = picks;
    const lit = goods.some(p => p.category === 'lighting');
    const rows = CATS.filter(c => goods.filter(p => p.category === c.id).length);
    const html = `<div class="wrap"><section class="hero" aria-label="Highlights"><div class="slides">
      ${banners.map((b, i) => `<div class="slide ${i ? '' : 'on'}" style="background:${esc(b.bg)}" ${i ? 'inert' : ''}><div class="t"><h${i ? 2 : 1}>${esc(b.title)}</h${i ? 2 : 1}><p>${esc(b.text)}</p><a class="btn ${i === 1 ? 'alt' : ''}" href="${safeUrl(b.link)}">${esc(b.button)}</a></div><img src="${safeUrl(b.image)}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></div>`).join('')}
      ${banners.length > 1 ? `<div class="arrows"><button data-sl="-1" aria-label="Previous slide">${ic('left')}</button><button data-sl="1" aria-label="Next slide">${ic('right')}</button></div>` : ''}</div>
      <a class="tile" style="background:#ffc02e" href="/combos"><h2>Combos that cost less</h2><span>See combos ${ic('right')}</span><img src="/img/products/combo-travel.webp" alt=""></a>
      <a class="tile" style="background:#cfe3ff" href="${lit ? '/shop?cat=lighting' : '/shop?sort=new'}"><h2>${lit ? 'Ready for lights out' : 'Just landed'}</h2><span>${lit ? 'Shop lighting' : 'See what is new'} ${ic('right')}</span><img src="/img/hero-outdoor.webp" alt=""></a></section>
      <ul class="perks"><li>${ic('cash')}Cash on delivery</li><li>${ic('truck')}Delivery in and outside Dhaka</li><li>${ic('layers')}Lower prices on combos</li><li>${ic('phone')}We call to confirm</li></ul>
      <section class="sec">${head('Shop by category')}<div class="cats">${CATS.map(c => `<a href="/shop?cat=${esc(c.id)}"><i style="background:${esc(c.tint)}"><img class="${/^\/img/.test(c.image) ? '' : 'photo'}" src="${safeUrl(c.image || '/brand/icon.svg')}" alt="" loading="lazy" width="300" height="300"></i>${esc(c.name)}</a>`).join('')}</div></section></div>
      ${top ? `<section class="sec dark band"><div class="wrap">${head('Our top picks', 'The ones we would buy first.', '/shop')}<div class="picks"><article class="lead"><a class="pic" href="${href(top)}" tabindex="-1" aria-hidden="true" style="background:${esc(tint(top))}">${img(top)}</a><div><h3><a href="${href(top)}">${esc(top.name)}</a></h3><p>${esc(top.text)}</p><div class="pr"><b>${money(top.price)}</b>${pct(top) ? `<s>${money(top.was)}</s><em>Save ${money(top.was - top.price)}</em>` : ''}</div><button class="btn" data-add="${esc(top.id)}">${ic('cart')}${top.options?.length ? 'Choose options' : 'Add to cart'}</button></div></article>${rest.map(card).join('')}</div></div></section>` : ''}
      ${fresh.length ? `<section class="sec wrap">${head('New arrivals', '', '/shop?sort=new')}<div class="rail" tabindex="0" role="region" aria-label="New arrivals">${fresh.slice(0, 12).map(card).join('')}</div></section>` : ''}
      ${combos.length ? `<section class="sec butter band"><div class="wrap">${head('Buy together, pay less', '', '/combos')}<div class="grid">${combos.slice(0, 4).map(card).join('')}</div></div></section>` : ''}
      ${rows.length ? `<section class="sec wrap">${head('Browse the shelves', '', '/shop')}<div class="pills">${rows.map((c, i) => `<button data-shelf="${esc(c.id)}" aria-pressed="${!i}">${esc(c.name)}</button>`).join('')}</div><div class="grid" id="shelf"></div></section>` : ''}`;
    return html;
  },
  wire() {
    const shelf = id => { $('#shelf').innerHTML = goods.filter(p => p.category === id).slice(0, 8).map(card).join(''); $$('[data-shelf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.shelf === id)); };
    const first = $('[data-shelf]'); if (first) shelf(first.dataset.shelf);
    $$('[data-shelf]').forEach(b => b.onclick = () => shelf(b.dataset.shelf));
    let at = 0; $$('[data-sl]').forEach(b => b.onclick = () => { const s = $$('.slide'); at = (at + +b.dataset.sl + s.length) % s.length; s.forEach((e, i) => { e.classList.toggle('on', i === at); e.inert = i !== at; }); });
  }
};
};
