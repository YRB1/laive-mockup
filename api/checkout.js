/* Laivestyle checkout — Vercel serverless function (free on Vercel, no packages).
   The browser sends { id, size }. Prices are read here, on the server, from the same
   Google Sheet / products.json the site uses, so a customer can't change the price.
   Needs one Vercel environment variable: STRIPE_SECRET_KEY (a restricted key is fine).
   The sheet link is read from js/config.js, so there is only one place to change it. */

const FREE_FROM = 7500;     // free UK delivery from £75 (in pence)
const DELIVERY = 395;       // otherwise £3.95

function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return rows.filter(r => r.join('').trim()).map(r => Object.fromEntries(head.map((h, j) => [h, (r[j] || '').trim()])));
}
const list = (v, sep = ',') => String(v || '').split(sep).map(x => x.trim()).filter(Boolean);
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const driveImg = u => { const m = String(u).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([\w-]+)/); return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600` : u; };

async function products(origin) {
  let url = process.env.PRODUCTS_CSV_URL;
  if (!url) {
    try { const c = await (await fetch(origin + '/js/config.js')).text(); const m = c.match(/productsCsvUrl:\s*'([^']*)'/); url = m && m[1]; } catch (e) {}
  }
  if (url) {
    try { const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now()); if (r.ok) return parseCSV(await r.text()); } catch (e) {}
  }
  const r = await fetch(origin + '/products.json');
  return r.json();
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return res.status(503).json({ error: 'Checkout opens soon. Follow @laivestyle_ for the drop.' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const origin = (req.headers['x-forwarded-proto'] || 'https') + '://' + req.headers.host;

  let rows;
  try { rows = await products(origin); } catch (e) { return res.status(502).json({ error: 'Could not load products.' }); }
  const p = rows.map(r => ({ ...r, id: r.id || slug(r.name + (r.colour ? ' ' + r.colour : '')) })).find(r => r.id === body.id);
  if (!p || /^(no|false|0|hidden)$/i.test(p.active || 'yes')) return res.status(404).json({ error: 'That product is not available.' });
  const sizes = list(p.sizes).length ? list(p.sizes) : ['One size'];
  const size = String(body.size || '');
  if (!sizes.includes(size)) return res.status(400).json({ error: 'Please pick a size.' });
  if (/sold/i.test(p.badge || '')) return res.status(409).json({ error: 'Sold out.' });
  const pence = Math.round(parseFloat(String(p.price).replace(/[£,]/g, '')) * 100);
  if (!(pence > 0)) return res.status(400).json({ error: 'This product has no price yet.' });

  const img = list(p.images).map(driveImg).map(u => /^https?:/.test(u) ? u : origin + '/' + u.replace(/^\//, ''))[0];
  const ship = pence >= FREE_FROM ? 0 : DELIVERY;
  const f = new URLSearchParams();
  f.append('mode', 'payment');
  f.append('line_items[0][quantity]', '1');
  f.append('line_items[0][price_data][currency]', 'gbp');
  f.append('line_items[0][price_data][unit_amount]', String(pence));
  f.append('line_items[0][price_data][product_data][name]', `${p.name}${p.colour ? ' — ' + p.colour : ''} (Size ${size})`);
  if (img) f.append('line_items[0][price_data][product_data][images][0]', img);
  f.append('shipping_address_collection[allowed_countries][0]', 'GB');
  f.append('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
  f.append('shipping_options[0][shipping_rate_data][display_name]', ship ? 'UK delivery (2–4 working days)' : 'Free UK delivery (2–4 working days)');
  f.append('shipping_options[0][shipping_rate_data][fixed_amount][amount]', String(ship));
  f.append('shipping_options[0][shipping_rate_data][fixed_amount][currency]', 'gbp');
  f.append('phone_number_collection[enabled]', 'true');
  f.append('allow_promotion_codes', 'true');
  f.append('client_reference_id', `${p.id}_${size}`.replace(/[^A-Za-z0-9_-]/g, '-'));
  f.append('metadata[product]', p.id);
  f.append('metadata[size]', size);
  f.append('success_url', origin + '/shop.html?order=success');
  f.append('cancel_url', origin + '/product.html?p=' + encodeURIComponent(p.id));

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: f.toString()
  });
  const s = await r.json();
  if (!r.ok) { console.error('Stripe error', s.error && s.error.message); return res.status(502).json({ error: 'Checkout is unavailable right now. Please try again.' }); }
  return res.status(200).json({ url: s.url });
};
