/* Edits data/store.js through the local server (server.mjs). */
(() => {
const D = window.STORE, m = document.querySelector('#m'), $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const src = u => esc(/^https?:/.test(u) ? u : '../' + (u || 'assets/brand/icon.svg'));
if (!['localhost', '127.0.0.1'].includes(location.hostname)) { $('.ab nav').remove(); m.innerHTML = '<div class="empty"><h2>Open this on your computer</h2><p>Products are managed from the project folder. Double-click “Manage products.bat” there.</p><a class="btn" href="../index.html">Go to the shop</a></div>'; return; }
const say = t => { const e = $('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3000); };
const money = n => D.settings.currency + Number(n || 0).toLocaleString('en-US'), combo = p => p.items?.length > 0;
async function save(next, msg = 'Saved') {
  try { const r = await fetch('/api/save', { method: 'POST', body: JSON.stringify(next) }); if (!r.ok) throw Error((await r.json()).error); Object.assign(D, next); say(msg); return true; }
  catch (e) { say('Not saved: ' + (e.message === 'Failed to fetch' ? 'the manager window was closed. Open it again.' : e.message)); return false; }
}
const slug = (t, taken) => { const b = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'; let s = b, i = 2; while (taken.some(x => x.id === s)) s = b + '-' + i++; return s; };
async function shrink(file) {
  const b = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, 'image/webp', .85)); if (out?.type !== 'image/webp') throw Error('Use Chrome or Edge to add photos');
  const r = await fetch('/api/photo', { method: 'POST', body: out }), j = await r.json(); if (!r.ok) throw Error(j.error); return j.path;
}
let photos = [];
const field = (id, label, v = '', o = {}) => `<label for="f-${id}">${label}<${o.area ? 'textarea' : 'input'} id="f-${id}" name="${id}" ${o.type ? `type="${o.type}"` : ''} ${o.type === 'number' ? 'min="0" step="1"' : ''} ${o.req ? 'required' : ''} ${o.area ? `>${esc(v)}</textarea>` : `value="${esc(v)}">`}${o.help ? `<small>${o.help}</small>` : ''}</label>`;
const photoBox = many => `<div><b>Photos</b><div class="ph" id="ph" style="margin:8px 0"></div><label for="f-ph">Add ${many ? 'photos' : 'a photo'}<input type="file" id="f-ph" accept="image/*" ${many ? 'multiple' : ''}><small>Square photos look best. They are resized for you.</small></label></div>`;
function wirePhotos(many) {
  const draw = () => { $('#ph').innerHTML = photos.map((p, i) => `<div><img src="${src(p)}" alt=""><button type="button" data-x="${i}" aria-label="Remove photo ${i + 1}">×</button></div>`).join(''); $$('[data-x]').forEach(b => b.onclick = () => { photos.splice(b.dataset.x, 1); draw(); }); };
  draw(); $('#f-ph').onchange = async e => { for (const f of e.target.files) try { const p = await shrink(f); photos = many ? [...photos, p] : [p]; draw(); } catch (x) { say('Could not add that photo: ' + x.message); } e.target.value = ''; };
}
const check = (n, label, on) => `<label class="pick ch" style="margin:0"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}>${label}</label>`;
const list = (rows, act) => rows.length ? `<ul class="tl">${rows.join('')}</ul>` : `<p class="note">${act}</p>`;

function products(only) {
  const rows = D.products.filter(p => combo(p) === only), samples = D.products.some(p => p.sample);
  m.innerHTML = `<div class="top2"><h1>${only ? 'Combos' : 'Products'}</h1><button class="btn" id="new">Add ${only ? 'combo' : 'product'}</button></div>${samples ? '<p class="note" style="margin-bottom:18px">The shop is showing sample products. When yours are ready, <button id="wipe" style="font-weight:700;text-decoration:underline">remove all samples</button>.</p>' : ''}
  ${list(rows.map(p => `<li><i><img src="${src(p.images?.[0])}" alt=""></i><div><b>${esc(p.name)}</b><small>${[p.sample && 'Sample', esc(D.categories.find(c => c.id === p.category)?.name || (only ? '' : 'No category')), !p.stock && 'Sold out', p.featured && 'Top pick', p.isNew && 'New', p.flash && 'Flash sale'].filter(Boolean).join(', ')}</small></div><b>${money(p.price)}</b><div class="row"><button data-e="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">Edit</button><button data-d="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button></div></li>`), `No ${only ? 'combos' : 'products'} yet. Add your first one.`)}`;
  $('#new').onclick = () => edit(null, only);
  $$('[data-e]').forEach(b => b.onclick = () => edit(D.products.find(p => p.id === b.dataset.e), only));
  $$('[data-d]').forEach(b => b.onclick = async () => { const id = b.dataset.d, p = D.products.find(p => p.id === id), used = D.products.filter(x => x.items?.includes(id)); if (used.length) return say(`First remove it from: ${used.map(x => x.name).join(', ')}`); if (confirm(`Delete “${p.name}”?`) && await save({ ...D, products: D.products.filter(x => x !== p) }, 'Deleted')) products(only); });
  if ($('#wipe')) $('#wipe').onclick = async () => {
    const keep = D.products.filter(p => !p.sample), ids = keep.map(p => p.id), broken = keep.filter(p => p.items?.some(i => !ids.includes(i)));
    if (broken.length) return say(`These combos still use samples: ${broken.map(x => x.name).join(', ')}`);
    if (confirm('Remove every sample product and combo? Products you added stay.') && await save({ ...D, products: keep }, 'Samples removed')) products(only);
  };
}
function edit(p, only) {
  const n = p || { stock: true, isNew: true }; photos = [...(n.images || [])]; window.scrollTo(0, 0);
  const pick = D.products.filter(x => !combo(x));
  m.innerHTML = `<div class="top2"><h1>${p ? 'Edit' : 'Add'} ${only ? 'combo' : 'product'}</h1><button class="btn alt" id="back">Cancel</button></div><form class="box f" id="fm">${field('name', 'Name', n.name, { req: 1 })}
  <div class="g2">${field('price', `Price (${esc(D.settings.currency)})`, n.price, { type: 'number', req: 1 })}${field('was', 'Old price (optional)', n.was || '', { type: 'number', help: 'Shown crossed out, with the saving.' })}</div>
  ${only ? `<fieldset><legend>Products in this combo</legend>${pick.map(x => `<label class="pick"><input type="checkbox" name="items" value="${esc(x.id)}" ${n.items?.includes(x.id) ? 'checked' : ''}>${esc(x.name)} (${money(x.price)})</label>`).join('')}</fieldset>` : `<label for="f-category">Category<select id="f-category" name="category" required>${D.categories.map(c => `<option value="${esc(c.id)}" ${n.category === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>`}
  ${photoBox(true)}${field('text', 'Short description', n.text, { area: 1 })}
  ${only ? '' : field('features', 'Key features', (n.features || []).join('\n'), { area: 1, help: 'One per line.' }) + field('specs', 'Specifications', Object.entries(n.specs || {}).map(([k, v]) => `${k}: ${v}`).join('\n'), { area: 1, help: 'One per line, like “Battery: 10,000 mAh”.' }) + field('options', 'Colours or sizes (optional)', (n.options || []).join(', '), { help: 'Separate with commas.' })}
  <div class="g2">${check('stock', 'In stock', n.stock)}${check('featured', 'Top pick on home page', n.featured)}${check('isNew', 'New arrival', n.isNew)}${check('flash', 'In flash sale', n.flash)}</div><p class="err" role="alert"></p><button class="btn">Save ${only ? 'combo' : 'product'}</button></form>`;
  wirePhotos(true); $('#back').onclick = () => products(only);
  $('#fm').onsubmit = async e => {
    e.preventDefault(); const d = new FormData(e.target), v = k => String(d.get(k) || '').trim(), lines = k => v(k).split('\n').map(s => s.trim()).filter(Boolean), items = d.getAll('items');
    if (only && items.length < 2) return $('.err').textContent = 'Choose at least two products.';
    const max = Math.max(0, ...D.products.map(x => x.featured || 0));
    const out = { ...n, id: n.id || slug(v('name'), D.products), name: v('name'), category: only ? '' : v('category'), price: +v('price'), was: +v('was') || 0, images: photos, text: v('text'), features: lines('features'), specs: Object.fromEntries(lines('specs').map(l => { const i = l.indexOf(':'); return i < 0 ? [l, 'Yes'] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })), options: v('options').split(',').map(s => s.trim()).filter(Boolean), stock: d.has('stock'), featured: d.has('featured') ? n.featured || max + 1 : 0, isNew: d.has('isNew'), flash: d.has('flash'), items };
    if (photos.some(x => x.includes('/p-')) || !photos.length) delete out.cutout;
    delete out.sample;
    if (await save({ ...D, products: p ? D.products.map(x => x === p ? out : x) : [out, ...D.products] })) products(only);
  };
}
function categories() {
  m.innerHTML = `<div class="top2"><h1>Categories</h1><button class="btn" id="new">Add category</button></div>${list(D.categories.map((c, i) => `<li><i style="background:${esc(c.tint)}"><img src="${src(c.image)}" alt=""></i><div><b>${esc(c.name)}</b><small>${D.products.filter(p => p.category === c.id).length} products</small></div><span></span><div class="row"><button data-u="${i}" ${i ? '' : 'disabled'} aria-label="Move ${esc(c.name)} up">Move up</button><button data-e="${i}" aria-label="Edit ${esc(c.name)}">Edit</button><button data-d="${i}" aria-label="Delete ${esc(c.name)}">Delete</button></div></li>`), 'No categories yet.')}`;
  $('#new').onclick = () => form(null); $$('[data-e]').forEach(b => b.onclick = () => form(D.categories[b.dataset.e]));
  $$('[data-u]').forEach(b => b.onclick = async () => { const a = [...D.categories], i = +b.dataset.u; [a[i - 1], a[i]] = [a[i], a[i - 1]]; if (await save({ ...D, categories: a })) categories(); });
  $$('[data-d]').forEach(b => b.onclick = async () => { const c = D.categories[b.dataset.d]; if (D.products.some(p => p.category === c.id)) return say('Move or delete its products first.'); if (confirm(`Delete “${c.name}”?`) && await save({ ...D, categories: D.categories.filter(x => x !== c) }, 'Deleted')) categories(); });
  function form(c) {
    photos = c?.image ? [c.image] : [];
    m.innerHTML = `<div class="top2"><h1>${c ? 'Edit' : 'Add'} category</h1><button class="btn alt" id="back">Cancel</button></div><form class="box f" id="fm">${field('name', 'Name', c?.name, { req: 1 })}${field('tint', 'Background colour', c?.tint || '#dbe8ff', { type: 'color' })}${photoBox(false)}<button class="btn">Save category</button></form>`;
    wirePhotos(false); $('#f-tint').style.height = '52px'; $('#back').onclick = categories;
    $('#fm').onsubmit = async e => { e.preventDefault(); const d = new FormData(e.target), name = d.get('name').trim(), out = { id: c?.id || slug(name, D.categories), name, image: photos[0] || '', tint: d.get('tint') }; if (await save({ ...D, categories: c ? D.categories.map(x => x === c ? out : x) : [...D.categories, out] })) categories(); };
  }
}
function bannersTab() {
  m.innerHTML = `<div class="top2"><h1>Home page banners</h1></div>${D.banners.map((b, i) => `<form class="box f" data-b="${i}" style="margin-bottom:18px">${field('title' + i, 'Headline', b.title, { req: 1 })}${field('text' + i, 'Text', b.text)}<div class="g2">${field('button' + i, 'Button', b.button, { req: 1 })}${field('link' + i, 'Button opens', b.link, { req: 1, help: 'For example shop.html?cat=audio' })}</div>${field('bg' + i, 'Background colour', b.bg, { type: 'color', help: 'Use a dark colour so the white text is readable.' })}<label for="b-ph${i}">Change picture<input type="file" id="b-ph${i}" name="file" accept="image/*"><small>A PNG with a transparent background looks best.</small></label><button class="btn">Save banner</button></form>`).join('')}`;
  $$('[type=color]').forEach(e => e.style.height = '52px');
  $$('[data-b]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const i = +f.dataset.b, d = new FormData(f), g = k => String(d.get(k + i)).trim(); try { const file = d.get('file'), image = file?.size ? await shrink(file) : D.banners[i].image; if (await save({ ...D, banners: D.banners.map((b, j) => j === i ? { title: g('title'), text: g('text'), button: g('button'), link: g('link'), bg: g('bg'), image } : b) })) f.reset(), bannersTab(); } catch (x) { say('Could not add that photo: ' + x.message); } });
}
function settings() {
  const s = D.settings;
  m.innerHTML = `<div class="top2"><h1>Shop details</h1></div><form class="box f" id="fm">${field('whatsapp', 'WhatsApp number', s.whatsapp, { type: 'tel', help: 'Orders are sent here. Start with the country code, like 8801XXXXXXXXX.' })}<div class="g2">${field('phone', 'Phone', s.phone, { type: 'tel' })}${field('email', 'Email', s.email, { type: 'email' })}</div>${field('address', 'Shop address', s.address)}${field('tagline', 'Line under the logo in the footer', s.tagline)}
  <div class="g2">${field('deliveryInside', 'Delivery inside Dhaka', s.deliveryInside, { type: 'number', req: 1 })}${field('deliveryOutside', 'Delivery outside Dhaka', s.deliveryOutside, { type: 'number', req: 1 })}${field('freeDeliveryOver', 'Free delivery over (0 = off)', s.freeDeliveryOver, { type: 'number' })}${field('flashEnds', 'Flash sale ends (optional)', s.flashEnds, { type: 'datetime-local' })}</div>${field('facebook', 'Facebook page link', s.facebook, { type: 'url' })}${field('instagram', 'Instagram link', s.instagram, { type: 'url' })}${field('youtube', 'YouTube link', s.youtube, { type: 'url' })}<p class="err" role="alert"></p><button class="btn">Save shop details</button></form>`;
  $('#fm').onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); for (const k of ['deliveryInside', 'deliveryOutside', 'freeDeliveryOver']) d[k] = +d[k] || 0; d.whatsapp = d.whatsapp.replace(/\D/g, ''); if (/^01\d{9}$/.test(d.whatsapp)) d.whatsapp = '88' + d.whatsapp; if (d.whatsapp && d.whatsapp.length < 11) return $('.err').textContent = 'Check the WhatsApp number.'; $('.err').textContent = ''; if (await save({ ...D, settings: { ...s, ...d } })) settings(); };
}
const T = { products: () => products(false), combos: () => products(true), categories, banners: bannersTab, settings };
const go = t => { $$('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); T[t](); };
$$('[data-tab]').forEach(b => b.onclick = () => go(b.dataset.tab)); go('products');
})();
