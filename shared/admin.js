/* Admin for both shops: orders, products, stock, messages and shop details. */
(() => {
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], m = $('#m');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = t => { const e = $('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3500); };
let D, tab = 'orders', photos = [], timer, dirty = false;
async function api(url, data) {
  let r, j = {};
  try { r = await fetch('/api/' + url, data === undefined ? {} : { method: 'POST', headers: { 'content-type': data instanceof Blob ? 'image/webp' : 'application/json' }, body: data instanceof Blob ? data : JSON.stringify(data) }); } catch { throw Error('No connection. Nothing was changed.'); }
  try { j = await r.json(); } catch { /* empty */ }
  if (r.status === 401 && url !== 'login') { login(); throw Error('Please sign in again.'); }
  if (!r.ok) throw Error(j.error || 'Something went wrong. Please try again.');
  return j;
}
const act = async (fn, done) => { try { await fn(); if (done) say(done); return true; } catch (e) { say(e.message); return false; } };
const money = n => D.settings.currency + Number(n || 0).toLocaleString('en-US'), combo = p => p.items.length > 0;
const when = d => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

function login() {
  clearInterval(timer);
  m.innerHTML = `<div class="login"><h1>Admin sign in</h1><form class="f"><label for="l-e">Email<input id="l-e" name="email" type="email" autocomplete="username" required></label><label for="l-p">Password<input id="l-p" name="password" type="password" autocomplete="current-password" required></label><p class="err" role="alert"></p><button class="btn">Sign in</button></form></div>`;
  $('form').onsubmit = async e => { e.preventDefault(); const b = $('.btn'); b.disabled = true; try { await api('login', Object.fromEntries(new FormData(e.target))); await start(); } catch (x) { if ($('.err')) { $('.err').textContent = x.message; b.disabled = false; } } };
}
async function start() {
  D = await api('admin/all');
  m.innerHTML = `<header class="top"><div><b>${esc(D.settings.name)}</b><nav>${Object.entries({ orders: 'Orders', products: 'Products', combos: 'Combos', categories: 'Categories', messages: 'Messages', banners: 'Banners', settings: 'Shop details' }).map(([k, v]) => `<button data-tab="${k}">${v}${k === 'orders' || k === 'messages' ? `<span class="n" id="n-${k}"></span>` : ''}</button>`).join('')}<a href="/" target="_blank">View shop</a></nav></div></header><div class="pg" id="pg"></div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { if (dirty && !confirm('Leave without saving?')) return; go(b.dataset.tab); });
  go(tab); clearInterval(timer); timer = setInterval(poll, 30000);
}
const pg = h => { dirty = false; $('#pg').innerHTML = h; $$('#pg form.f').forEach(f => f.oninput = () => dirty = true); };
const go = t => { tab = t; $$('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); badges(); T[t](); };
function badges() { const n = D.stats.fresh, u = D.messages.filter(x => !x.done).length; $('#n-orders').textContent = n || ''; $('#n-messages').textContent = u || ''; document.title = `${n ? `(${n}) ` : ''}Admin | ${D.settings.name}`; }
const reload = async () => { D = await api('admin/all'); badges(); };
async function poll() { const was = D.stats.fresh; try { await reload(); } catch { return; } if (D.stats.fresh > was) { say('New order'); if (tab === 'orders' && !$('details[open]')) T.orders(); } }
const warn = () => D.settings.open ? '' : `<p class="note">The shop is closed to orders. Open it in <button data-go="settings">Shop details</button> when you are ready.</p>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

/* orders */
const LABEL = { new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned' };
const NEXT = { new: ['confirmed', 'cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['delivered', 'returned'], delivered: ['returned'], cancelled: ['new'], returned: [] };
const DO = { confirmed: 'Mark confirmed', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel order', returned: 'Mark returned', new: 'Reopen order' };
let of = { status: '', q: '', from: 0 };
async function orders(openId) {
  let r; try { r = await api('admin/orders?' + new URLSearchParams(of)); } catch (e) { return say(e.message); } if (tab !== 'orders') return;
  pg(`<div class="hd"><h1>Orders</h1><a class="btn alt" href="/api/admin/orders.csv">Download all (CSV)</a></div>${warn()}
  <div class="kp"><div><b>${D.stats.fresh}</b><span>waiting for you</span></div><div><b>${D.stats.month}</b><span>orders in 30 days</span></div><div><b>${money(D.stats.earned)}</b><span>delivered in 30 days</span></div></div>
  <div class="pills">${[['', 'All'], ...Object.entries(LABEL)].map(([k, v]) => `<button data-s="${k}" aria-pressed="${of.status === k}">${v}</button>`).join('')}</div><form id="sq" style="margin-bottom:14px"><input class="sr-in" type="search" name="q" aria-label="Search orders" placeholder="Search by order number, phone or name" value="${esc(of.q)}"></form>
  ${r.orders.map(o => `<details class="od" data-id="${o.id}" ${o.id == openId ? 'open' : ''}><summary><b>${esc(o.no)}</b><span>${esc(o.name)}<small>${esc(o.phone)}, ${when(o.created_at)}</small></span><b>${money(o.total)}</b><span class="st ${o.status}">${LABEL[o.status]}</span></summary><div class="in"><div>${o.items.map(i => `<div class="l"><span>${i.qty} × ${esc(i.name)}${i.opt ? ` (${esc(i.opt)})` : ''}</span><span>${money(i.qty * i.price)}</span></div>`).join('')}<div class="l"><span>Delivery, ${o.area} Dhaka</span><span>${money(o.delivery)}</span></div><div class="l tt"><span>Collect on delivery</span><span>${money(o.total)}</span></div></div>
    <div><p><b>${esc(o.name)}</b><br>${esc(o.address)}</p>${o.note ? `<p style="margin-top:8px"><b>Note:</b> ${esc(o.note)}</p>` : ''}<div class="row" style="margin-top:12px"><a class="btn alt" href="tel:${esc(o.phone)}">Call</a><a class="btn alt" target="_blank" rel="noopener" href="https://wa.me/88${esc(o.phone)}?text=${encodeURIComponent(`Hi ${o.name}, this is ${D.settings.name} about your order ${o.no}.`)}">WhatsApp</a></div></div>
    <form class="nt" style="grid-column:1/-1;display:grid;gap:10px"><label>Private note<input class="sr-in" name="admin_note" value="${esc(o.admin_note)}" placeholder="Courier number, call result"></label><div class="row">${NEXT[o.status].map((s, i) => `<button type="button" class="btn ${i || s === 'returned' || s === 'new' ? 'alt' : ''}" data-st="${s}">${DO[s]}</button>`).join('')}<button class="btn alt">Save note</button></div></form></div></details>`).join('') || `<p class="note">${of.q || of.status ? 'No orders match.' : 'No orders yet. New ones appear here by themselves.'}</p>`}
  <div class="row">${of.from ? '<button class="btn alt" id="pv">Newer</button>' : ''}${r.more ? '<button class="btn alt" id="nx">Older</button>' : ''}</div>`);
  $$('[data-s]').forEach(b => b.onclick = () => { of = { ...of, status: b.dataset.s, from: 0 }; orders(); });
  $('#sq').onsubmit = e => { e.preventDefault(); of = { ...of, q: new FormData(e.target).get('q').trim(), from: 0 }; orders(); };
  if ($('#pv')) $('#pv').onclick = () => { of.from = Math.max(0, of.from - 30); orders(); }; if ($('#nx')) $('#nx').onclick = () => { of.from += 30; orders(); };
  $$('.od').forEach(d => { const id = d.dataset.id;
    $('.nt', d).onsubmit = e => { e.preventDefault(); act(() => api('admin/order', { id, admin_note: new FormData(e.target).get('admin_note') }), 'Note saved'); };
    $$('[data-st]', d).forEach(b => b.onclick = async () => { const s = b.dataset.st; if (['cancelled', 'returned'].includes(s) && !confirm(`${DO[s]}? The items go back into stock.`)) return; b.disabled = true; if (await act(() => api('admin/order', { id, status: s }), LABEL[s])) { await reload(); orders(id); } else b.disabled = false; });
  });
}

/* forms */
async function shrink(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, 'image/webp', .82)); if (out?.type !== 'image/webp') throw Error('This browser cannot prepare photos. Use Chrome or Edge.');
  return (await api('admin/photo', out)).path;
}
const field = (id, label, v = '', o = {}) => `<label for="f-${id}">${label}<${o.area ? 'textarea' : 'input'} id="f-${id}" name="${id}" ${o.type ? `type="${o.type}"` : ''} ${o.type === 'number' ? 'min="0" step="1" inputmode="numeric"' : ''} ${o.req ? 'required' : ''} ${o.ac ? `autocomplete="${o.ac}"` : ''} ${o.area ? `${o.tall ? 'style="min-height:220px"' : ''}>${esc(v)}</textarea>` : `value="${esc(v)}">`}${o.help ? `<small>${o.help}</small>` : ''}</label>`;
const check = (n, label, on) => `<label class="ck"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}>${label}</label>`;
const pic = p => p ? `<img src="${esc(p)}" alt="">` : '';
const photoBox = many => `<div><b>Photos</b><div class="ph" id="ph" style="margin:8px 0"></div><label for="f-ph">Add ${many ? 'photos' : 'a photo'}<input type="file" id="f-ph" accept="image/*" ${many ? 'multiple' : ''}><small>Square photos look best. They are resized for you${many ? '. The first one is the main photo' : ''}.</small></label></div>`;
function wirePhotos(many) {
  const draw = () => { $('#ph').innerHTML = photos.map((p, i) => `<div>${pic(p)}<button type="button" data-x="${i}" aria-label="Remove photo ${i + 1}">×</button></div>`).join(''); $$('[data-x]').forEach(b => b.onclick = () => { photos.splice(b.dataset.x, 1); dirty = true; draw(); }); };
  draw(); $('#f-ph').onchange = async e => { const save = $('form.f .btn:last-of-type'); save.disabled = true; for (const f of e.target.files) try { const p = await shrink(f); photos = many ? [...photos, p].slice(0, 8) : [p]; draw(); } catch (x) { say(`Could not add ${f.name}: ${x.message}`); } e.target.value = ''; save.disabled = false; };
}

function products(only) {
  const rows = D.products.filter(p => combo(p) === only), samples = D.products.some(p => p.sample);
  pg(`<div class="hd"><h1>${only ? 'Combos' : 'Products'}</h1><button class="btn" id="new">Add ${only ? 'combo' : 'product'}</button></div>${samples ? '<p class="note">The shop is showing sample products. Add yours, then <button id="wipe">remove all samples</button>.</p>' : ''}
  ${rows.length ? `<ul class="tl">${rows.map(p => `<li><i>${pic(p.images[0])}</i><div><b>${esc(p.name)}</b><small>${[p.sample && 'Sample', esc(D.categories.find(c => c.id === p.category)?.name || ''), !p.active && 'Hidden', p.stock === 0 ? 'Sold out' : p.stock != null && `${p.stock} in stock`, p.featured && 'Top pick', p.is_new && 'New', p.flash_price != null && `Flash price ${money(p.flash_price)}`].filter(Boolean).join(', ')}</small></div><b>${money(p.price)}</b><div class="row"><button data-e="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">Edit</button><button data-d="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button></div></li>`).join('')}</ul>` : `<p class="note">No ${only ? 'combos' : 'products'} yet. Add your first one.</p>`}`);
  $('#new').onclick = () => edit(null, only); $$('[data-e]').forEach(b => b.onclick = () => edit(D.products.find(p => p.id === b.dataset.e), only));
  $$('[data-d]').forEach(b => b.onclick = async () => { const p = D.products.find(p => p.id === b.dataset.d); if (confirm(`Delete “${p.name}”? Past orders keep its name.`) && await act(() => api('admin/product/delete', { id: p.id }), 'Deleted')) { await reload(); products(only); } });
  if ($('#wipe')) $('#wipe').onclick = async () => { if (confirm('Remove every sample product and combo? Products you added stay.') && await act(() => api('admin/samples/delete', {}), 'Samples removed')) { await reload(); products(only); } };
}
function edit(p, only) {
  const n = p || { active: true, is_new: true, items: [] }; photos = [...(n.images || [])]; scrollTo(0, 0);
  pg(`<div class="hd"><h1>${p ? 'Edit' : 'Add'} ${only ? 'combo' : 'product'}</h1><button class="btn alt" id="back">Cancel</button></div><form class="f">${field('name', 'Name', n.name, { req: 1 })}
  <div class="g2">${field('price', `Price (${esc(D.settings.currency)})`, n.price, { type: 'number', req: 1 })}${field('was', 'Old price (optional)', n.was || '', { type: 'number', help: 'Shown crossed out, with the saving.' })}${field('flash_price', 'Flash sale price (optional)', n.flash_price ?? '', { type: 'number', help: 'Used only while the flash sale is running.' })}${only ? '' : field('stock', 'How many in stock', n.stock ?? '', { type: 'number', help: 'Goes down with each order. Empty means no limit.' })}</div>
  ${only ? `<fieldset><legend>Products in this combo</legend>${D.products.filter(x => !combo(x)).map(x => `<label class="ck"><input type="checkbox" name="items" value="${esc(x.id)}" ${n.items.includes(x.id) ? 'checked' : ''}>${esc(x.name)} (${money(x.price)})</label>`).join('')}</fieldset>` : `<label for="f-category">Category<select id="f-category" name="category" required>${D.categories.map(c => `<option value="${esc(c.id)}" ${n.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`}
  ${photoBox(true)}${field('text', 'Description', n.text, { area: 1 })}${only ? '' : field('features', 'Key features', (n.features || []).join('\n'), { area: 1, help: 'One per line.' }) + field('specs', 'Specifications', Object.entries(n.specs || {}).map(([k, v]) => `${k}: ${v}`).join('\n'), { area: 1, help: 'One per line, like “Battery: 10,000 mAh”.' })}${field('options', 'Colours or sizes (optional)', (n.options || []).join(', '), { help: 'Separate with commas. They share the same stock number.' })}
  <div class="g2">${check('active', 'Show in shop', n.active)}${check('featured', 'Top pick on home page', n.featured)}${check('is_new', 'New arrival', n.is_new)}</div><p class="err" role="alert"></p><button class="btn">Save ${only ? 'combo' : 'product'}</button></form>`);
  wirePhotos(true); $('#back').onclick = () => products(only);
  $('form.f').onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target), v = k => String(f.get(k) ?? '').trim(), lines = k => v(k).split('\n').map(s => s.trim()).filter(Boolean), b = $('form.f .btn:last-of-type');
    b.disabled = true;
    try {
      await api('admin/product', { id: n.id, name: v('name'), category: v('category'), price: v('price'), was: v('was') || 0, flash_price: v('flash_price'), stock: v('stock'), images: photos, text: v('text'), features: lines('features'), specs: lines('specs').map(l => { const i = l.indexOf(':'); return i < 0 ? [l, 'Yes'] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }), options: v('options').split(','), items: f.getAll('items'), active: f.has('active'), featured: f.has('featured') ? n.featured || Math.max(0, ...D.products.map(x => x.featured)) + 1 : 0, is_new: f.has('is_new') });
      await reload(); products(only); say('Saved');
    } catch (x) { if ($('.err')) { $('.err').textContent = x.message; b.disabled = false; } }
  };
}
function categories() {
  const put = async (c, msg) => { if (await act(() => api('admin/categories', { categories: c }), msg)) { await reload(); categories(); return true; } };
  pg(`<div class="hd"><h1>Categories</h1><button class="btn" id="new">Add category</button></div><ul class="tl">${D.categories.map((c, i) => `<li><i style="background:${esc(c.tint)}">${pic(c.image)}</i><div><b>${esc(c.name)}</b><small>${D.products.filter(p => p.category === c.id).length} products</small></div><span></span><div class="row"><button data-u="${i}" ${i ? '' : 'disabled'} aria-label="Move ${esc(c.name)} up">Move up</button><button data-e="${i}" aria-label="Edit ${esc(c.name)}">Edit</button><button data-d="${i}" aria-label="Delete ${esc(c.name)}">Delete</button></div></li>`).join('')}</ul>`);
  const form = c => { photos = c?.image ? [c.image] : []; pg(`<div class="hd"><h1>${c ? 'Edit' : 'Add'} category</h1><button class="btn alt" id="back">Cancel</button></div><form class="f">${field('name', 'Name', c?.name, { req: 1 })}${field('tint', 'Background colour', c?.tint || '#dbe8ff', { type: 'color' })}${photoBox(false)}<button class="btn">Save category</button></form>`); wirePhotos(false); $('#back').onclick = categories; $('form.f').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target), o = { id: c?.id, name: f.get('name'), tint: f.get('tint'), image: photos[0] || '' }; put(c ? D.categories.map(x => x === c ? o : x) : [...D.categories, o], 'Saved'); }; };
  $('#new').onclick = () => form(); $$('[data-e]').forEach(b => b.onclick = () => form(D.categories[b.dataset.e]));
  $$('[data-u]').forEach(b => b.onclick = () => { const a = [...D.categories], i = +b.dataset.u; [a[i - 1], a[i]] = [a[i], a[i - 1]]; put(a); });
  $$('[data-d]').forEach(b => b.onclick = () => { const c = D.categories[b.dataset.d]; if (confirm(`Delete “${c.name}”?`)) put(D.categories.filter(x => x !== c), 'Deleted'); });
}
function messages() {
  pg(`<div class="hd"><h1>Messages</h1></div>${D.messages.map(x => `<div class="f"><div class="hd" style="margin:0"><div><b>${esc(x.name)}</b><small style="display:block">${esc(x.phone)}, ${when(x.at)}</small></div><div class="row"><a class="btn alt" href="tel:${esc(x.phone)}">Call</a><button class="btn ${x.done ? 'alt' : ''}" data-m="${x.id}" data-v="${x.done ? '' : 1}">${x.done ? 'Mark as open' : 'Mark as answered'}</button></div></div><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(x.body)}</p></div>`).join('') || '<p class="note">No messages yet.</p>'}`);
  $$('[data-m]').forEach(b => b.onclick = async () => { if (await act(() => api('admin/message', { id: b.dataset.m, done: !!b.dataset.v }))) { await reload(); messages(); } });
}
function banners() {
  const B = D.settings.banners;
  pg(`<div class="hd"><h1>Home page banners</h1></div>${B.map((b, i) => `<form class="f" data-b="${i}"><h2>Banner ${i + 1}</h2>${field('title' + i, 'Headline', b.title, { req: 1 })}${field('text' + i, 'Text', b.text)}<div class="g2">${field('button' + i, 'Button', b.button, { req: 1 })}${field('link' + i, 'Button opens', b.link, { req: 1, help: 'For example /shop?cat=audio' })}</div>${field('bg' + i, 'Background colour', b.bg, { type: 'color', help: 'Use a dark colour so the white text is readable.' })}<label for="b-ph${i}">Change picture<input type="file" id="b-ph${i}" name="file" accept="image/*"><small>A PNG with a transparent background looks best.</small></label><div class="row"><button class="btn">Save banner</button>${B.length > 1 ? `<button type="button" class="btn alt" data-rm="${i}">Delete</button>` : ''}</div></form>`).join('')}${B.length < 6 ? '<button class="btn alt" id="add">Add banner</button>' : ''}`);
  const put = async (b, msg) => { if (await act(() => api('admin/settings', { banners: b }), msg)) { await reload(); banners(); } };
  $$('[data-b]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const i = +f.dataset.b, d = new FormData(f), g = k => d.get(k + i); let image = B[i].image; const file = d.get('file'); if (file?.size && !await act(async () => { image = await shrink(file); })) return; put(B.map((b, j) => j === i ? { title: g('title'), text: g('text'), button: g('button'), link: g('link'), bg: g('bg'), image } : b), 'Saved'); });
  $$('[data-rm]').forEach(b => b.onclick = () => { if (confirm('Delete this banner?')) put(B.filter((_, i) => i !== +b.dataset.rm), 'Deleted'); });
  if ($('#add')) $('#add').onclick = () => put([...B, { title: 'New banner', text: '', button: 'Shop now', link: '/shop', image: '', bg: B[0].bg }], 'Banner added. Fill it in below.');
}
function settings() {
  const s = D.settings, local = s.flashEnds ? new Date(new Date(s.flashEnds) - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  pg(`<div class="hd"><h1>Shop details</h1></div><p class="note ${s.open ? 'ok' : ''}">${s.open ? 'The shop is open and taking orders.' : 'The shop is closed. Customers can look around but not order, and Google is told not to list it.'} <button id="op">${s.open ? 'Close the shop' : 'Open the shop'}</button></p>
  <form class="f" id="fs"><h2>Contact</h2><div class="g2">${field('phone', 'Phone', s.phone, { type: 'tel' })}${field('whatsapp', 'WhatsApp number', s.whatsapp, { type: 'tel' })}${field('email', 'Email', s.email, { type: 'email' })}${field('address', 'Shop address', s.address)}</div>${field('tagline', 'Short line about the shop', s.tagline)}<h2>Delivery</h2><div class="g2">${field('deliveryInside', 'Inside Dhaka', s.deliveryInside, { type: 'number', req: 1 })}${field('deliveryOutside', 'Outside Dhaka', s.deliveryOutside, { type: 'number', req: 1 })}${field('freeDeliveryOver', 'Free delivery over (0 = off)', s.freeDeliveryOver, { type: 'number' })}${field('flashEnds', 'Flash sale ends', local, { type: 'datetime-local', help: 'Empty means it runs until you remove the flash prices.' })}</div><h2>Social pages</h2>${field('facebook', 'Facebook', s.facebook, { type: 'url' })}${field('instagram', 'Instagram', s.instagram, { type: 'url' })}${field('youtube', 'YouTube', s.youtube, { type: 'url' })}<button class="btn">Save shop details</button></form>
  <form class="f" id="fp"><h2>Page text</h2><small>Leave an empty line between paragraphs. Start a line with ## for a heading, or - for a list.</small>${['about', 'delivery', 'returns', 'privacy', 'terms'].map(k => field(k, k[0].toUpperCase() + k.slice(1), s.pages?.[k], { area: 1, tall: 1 })).join('')}<button class="btn">Save page text</button></form>
  <form class="f" id="fw"><h2>Your password</h2><small>Signed in as ${esc(D.email)}</small>${field('old', 'Current password', '', { type: 'password', req: 1, ac: 'current-password' })}${field('next', 'New password', '', { type: 'password', req: 1, ac: 'new-password', help: 'At least 10 characters.' })}<div class="row"><button class="btn">Change password</button><button type="button" class="btn alt" id="out">Sign out</button></div></form>`);
  const put = async (d, msg) => { if (await act(() => api('admin/settings', d), msg)) { await reload(); settings(); } };
  $('#op').onclick = () => put({ open: !s.open }, s.open ? 'Shop closed' : 'Shop open');
  $('#fs').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); if (d.flashEnds) d.flashEnds = new Date(d.flashEnds).toISOString(); put(d, 'Saved'); };
  $('#fp').onsubmit = e => { e.preventDefault(); put({ pages: Object.fromEntries(new FormData(e.target)) }, 'Saved'); };
  $('#fw').onsubmit = async e => { e.preventDefault(); if (await act(() => api('admin/password', Object.fromEntries(new FormData(e.target))), 'Password changed')) settings(); };
  $('#out').onclick = async () => { if (await act(() => api('admin/logout', {}))) login(); };
}
const T = { orders: () => orders(), products: () => products(false), combos: () => products(true), categories, messages, banners, settings };
start().catch(() => { if (!$('.login')) login(); });
})();
