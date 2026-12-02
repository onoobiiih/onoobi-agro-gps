'use strict';
/* ONOOBI Agro GPS Pro — site, loja do Plus e servidor de licenças. Node 18+, sem dependências. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const Store = require('./lib/store'), L = require('./lib/license'), { Billing, PRICES } = require('./lib/billing'), { zip, walk } = require('./lib/zip');

const env = process.env, PORT = +env.PORT || 10000;
const SITE = String(env.SITE_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const PUB = path.join(__dirname, 'public'), APP = path.join(__dirname, 'app', 'index.html'), DL = path.join(__dirname, 'download');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

let store, keys, billing;
const J = (res, code, o, h = {}) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, h)); res.end(JSON.stringify(o)); };
const raw = (req, max = 65536) => new Promise((ok, no) => { let b = ''; req.setEncoding('utf8'); req.on('data', d => { b += d; if (b.length > max) { no(Object.assign(new Error('Corpo grande demais'), { status: 413 })); req.destroy(); } }); req.on('end', () => ok(b)); req.on('error', no); });
const body = async req => { const r = await raw(req); try { return r ? JSON.parse(r) : {}; } catch (e) { throw Object.assign(new Error('JSON inválido'), { status: 400 }); } };
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const hits = new Map(); function limit(req, key, n, ms) { const k = key + ipOf(req), now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); if (a.length >= n) throw Object.assign(new Error('Muitas tentativas. Aguarde um pouco.'), { status: 429 }); a.push(now); hits.set(k, a); }
setInterval(() => hits.clear(), 3600e3).unref();
const orderOf = (id, secret) => { const o = store.get('orders', String(id || '')); if (!o || !secret || o.secret !== secret) throw Object.assign(new Error('Pedido não encontrado'), { status: 404 }); return o; };
const pubLic = lic => ({ key: lic.key, email: lic.email, status: lic.status === 'active' && lic.expiresAt < Date.now() ? 'expired' : lic.status, expiresAt: lic.expiresAt, renews: !!lic.renews, plan: lic.plan, provider: lic.provider, devices: (lic.devices || []).length });

/* ---------- app e pacote com o endereço e a chave pública deste site ---------- */
const inject = html => html.replace('<script>', `<script>window.ONOOBI_SITE=${JSON.stringify({ url: SITE, pub: keys.publicRaw })};</script><script>`);
let appCache = null, zipCache = null;
function appHtml() { if (!appCache) appCache = inject(fs.readFileSync(APP, 'utf8')); return appCache; }
function packageZip() {
  if (zipCache) return zipCache; const root = 'ONOOBI_AgroGPSPro', entries = [];
  for (const f of walk(DL)) entries.push({ name: `${root}/${f}`, data: fs.readFileSync(path.join(DL, f)) });
  const app = Buffer.from(appHtml()); entries.push({ name: `${root}/bridge/app/index.html`, data: app }, { name: `${root}/app/dist/index.html`, data: app });
  return (zipCache = zip(entries));
}

/* ---------- admin ---------- */
const adminTok = () => env.ADMIN_PASSWORD ? crypto.createHmac('sha256', env.ADMIN_PASSWORD).update('onoobi-admin:' + Math.floor(Date.now() / 864e5)).digest('hex') : null;
function admin(req) { const t = String(req.headers.authorization || '').replace(/^Bearer /, ''), ok = adminTok(); if (!ok || !t || t.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(ok))) throw Object.assign(new Error('Acesso negado'), { status: 401 }); }

const routes = {
  'GET /api/health': (req, res) => J(res, 200, { ok: true, store: store.kind, time: Date.now() }),
  'GET /api/config': (req, res) => J(res, 200, { site: SITE, prices: PRICES(), methods: billing.enabledMethods(), publicKey: keys.publicRaw, paypalClientId: billing.providers.paypal.enabled() ? env.PAYPAL_CLIENT_ID : null, paypalEnv: env.PAYPAL_ENV || 'sandbox' }),
  'POST /api/checkout': async (req, res) => {
    limit(req, 'co', 20, 600e3); const b = await body(req), o = await billing.createOrder(b);
    const prov = { stripe: 'stripe', mp_card: 'mercadopago', mp_pix: 'mercadopago', paypal: 'paypal', venmo: 'paypal', zelle: 'zelle' }[o.method];
    try { const r = await billing.providers[prov].checkout(o); J(res, 200, Object.assign({ order: o.id, secret: o.secret }, r)); }
    catch (e) { await store.update('orders', o.id, x => { x.status = 'failed'; x.error = e.message; }); await store.event('error', { where: 'checkout', method: o.method, msg: e.message }); throw Object.assign(new Error('Não foi possível iniciar o pagamento: ' + e.message), { status: 502 }); }
  },
  'GET /api/order': (req, res, q) => { const o = orderOf(q.o, q.s); J(res, 200, { id: o.id, status: o.status, method: o.method, plan: o.plan, amount: o.amount, currency: o.currency, code: o.code, email: o.email, renews: o.renews, licenseKey: o.status === 'paid' ? o.licenseKey : null, expiresAt: o.licenseKey ? (store.get('licenses', o.licenseKey) || {}).expiresAt : null }); },
  'POST /api/paypal/subscription': async (req, res) => { const b = await body(req), o = orderOf(b.o, b.s); const lic = await billing.providers.paypal.subscriptionApproved(o, String(b.subscriptionId || '')); J(res, 200, { ok: true, licenseKey: lic.key }); },
  'POST /api/paypal/order': async (req, res) => { const b = await body(req), o = orderOf(b.o, b.s); J(res, 200, { id: await billing.providers.paypal.createOrder(o) }); },
  'POST /api/paypal/capture': async (req, res) => { const b = await body(req), o = orderOf(b.o, b.s); const lic = await billing.providers.paypal.capture(o, String(b.id || '')); J(res, 200, { ok: true, licenseKey: lic.key }); },
  'POST /api/zelle/sent': async (req, res) => { const b = await body(req), o = orderOf(b.o, b.s); if (o.method !== 'zelle') throw Object.assign(new Error('Pedido não é Zelle'), { status: 400 }); await store.update('orders', o.id, x => { x.status = x.status === 'paid' ? 'paid' : 'awaiting'; x.ext.sentAt = Date.now(); x.ext.sender = String(b.sender || '').slice(0, 120); }); await store.event('zelle', { order: o.id }); J(res, 200, { ok: true }); },
  'POST /api/webhooks/stripe': async (req, res) => { try { J(res, 200, await billing.providers.stripe.webhook(await raw(req, 1e6), req.headers)); } catch (e) { await store.event('error', { where: 'stripe', msg: e.message }); J(res, 400, { error: e.message }); } },
  'POST /api/webhooks/mercadopago': async (req, res, q) => { J(res, 200, await billing.providers.mercadopago.webhook(await raw(req, 1e6), req.headers, q)); },
  'POST /api/webhooks/paypal': async (req, res) => { J(res, 200, await billing.providers.paypal.webhook(await raw(req, 1e6), req.headers)); },
  /* ---------- licenças (usadas pelo app) ---------- */
  'POST /api/license/activate': async (req, res) => {
    limit(req, 'act', 15, 600e3); const b = await body(req), lic = billing.licenseByKey(b.key);
    if (!lic) throw Object.assign(new Error('Chave não encontrada. Confira as letras e os números.'), { status: 404 });
    if (lic.status === 'revoked') throw Object.assign(new Error('Esta licença foi desativada. Fale com o suporte.'), { status: 403 });
    if (lic.expiresAt < Date.now()) throw Object.assign(new Error('Esta licença venceu em ' + new Date(lic.expiresAt).toLocaleDateString('pt-BR') + '. Renove em ' + SITE + '/conta'), { status: 402 });
    const dev = String(b.device || 'aparelho').slice(0, 80); lic.devices = lic.devices || []; const d = lic.devices.find(x => x.name === dev);
    if (d) d.at = Date.now(); else { if (lic.devices.length >= 10) lic.devices.sort((a, b2) => a.at - b2.at).shift(); lic.devices.push({ name: dev, at: Date.now() }); }
    await store.put('licenses', lic.key, lic); await store.event('activate', { license: lic.key, device: dev });
    J(res, 200, { token: L.tokenFor(keys, lic), license: pubLic(lic) });
  },
  'POST /api/license/refresh': async (req, res) => {
    limit(req, 'ref', 60, 600e3); const b = await body(req), p = L.verify(keys, b.token); if (!p) throw Object.assign(new Error('Licença inválida'), { status: 400 });
    const lic = billing.licenseByKey(p.k); if (!lic) return J(res, 200, { status: 'revoked', exp: 0 });
    if (lic.status === 'revoked') return J(res, 200, { status: 'revoked', exp: 0 });
    if (lic.expiresAt < Date.now()) return J(res, 200, { status: 'expired', exp: lic.expiresAt });
    J(res, 200, { token: L.tokenFor(keys, lic), license: pubLic(lic) });
  },
  /* ---------- minha conta ---------- */
  'POST /api/account': async (req, res) => {
    limit(req, 'acc', 20, 600e3); const b = await body(req), lic = billing.licenseByKey(b.key);
    if (!lic || lic.email !== String(b.email || '').trim().toLowerCase()) throw Object.assign(new Error('E-mail e chave não conferem'), { status: 404 });
    const orders = (lic.orders || []).map(id => store.get('orders', id)).filter(Boolean).map(o => ({ date: o.paidAt || o.createdAt, plan: o.plan, amount: o.amount, currency: o.currency, method: o.method, status: o.status }));
    J(res, 200, { license: pubLic(lic), orders, devices: lic.devices || [] });
  },
  'POST /api/account/cancel': async (req, res) => { limit(req, 'acc', 20, 600e3); const b = await body(req), lic = billing.licenseByKey(b.key); if (!lic || lic.email !== String(b.email || '').trim().toLowerCase()) throw Object.assign(new Error('E-mail e chave não conferem'), { status: 404 }); const l2 = await billing.cancel(lic); J(res, 200, { license: pubLic(l2) }); },
  'POST /api/account/resend': async (req, res) => { limit(req, 'rs', 5, 3600e3); const b = await body(req), em = String(b.email || '').trim().toLowerCase(); const lic = store.find('licenses', l => l.email === em && l.status !== 'revoked'); if (lic) { const o = store.get('orders', (lic.orders || []).slice(-1)[0]) || { plan: lic.plan || 'month' }; await billing.mailLicense(lic, o); } J(res, 200, { ok: true, mail: !!(env.RESEND_API_KEY && env.MAIL_FROM) }); },
  /* ---------- administração ---------- */
  'POST /api/admin/login': async (req, res) => { limit(req, 'adm', 8, 900e3); const b = await body(req); if (!env.ADMIN_PASSWORD) throw Object.assign(new Error('Defina ADMIN_PASSWORD no Render para usar o painel'), { status: 503 }); const a = Buffer.from(String(b.password || '')), e = Buffer.from(env.ADMIN_PASSWORD); if (a.length !== e.length || !crypto.timingSafeEqual(a, e)) throw Object.assign(new Error('Senha incorreta'), { status: 401 }); J(res, 200, { token: adminTok() }); },
  'GET /api/admin/data': (req, res) => { admin(req); const lic = store.list('licenses'), now = Date.now(); J(res, 200, { orders: store.list('orders').sort((a, b) => b.createdAt - a.createdAt).slice(0, 500), licenses: lic.sort((a, b) => b.createdAt - a.createdAt), events: store.list('events').sort((a, b) => b.at - a.at).slice(0, 200),
    stats: { active: lic.filter(l => l.status === 'active' && l.expiresAt > now).length, renewing: lic.filter(l => l.renews && l.expiresAt > now).length, paid30: store.list('orders').filter(o => o.status === 'paid' && o.paidAt > now - 30 * 864e5).reduce((m, o) => { m[o.currency] = +((m[o.currency] || 0) + o.amount).toFixed(2); return m; }, {}), awaiting: store.list('orders').filter(o => o.status === 'awaiting').length }, store: store.kind, methods: billing.enabledMethods().map(m => m.id) }); },
  'POST /api/admin/confirm': async (req, res) => { admin(req); const b = await body(req); const lic = await billing.markPaid(String(b.order)); J(res, 200, { license: pubLic(lic) }); },
  'POST /api/admin/reject': async (req, res) => { admin(req); const b = await body(req); await store.update('orders', String(b.order), o => { if (o.status !== 'paid') o.status = 'rejected'; }); J(res, 200, { ok: true }); },
  'POST /api/admin/grant': async (req, res) => { admin(req); const b = await body(req), days = Math.max(1, Math.min(3650, +b.days || 30)), em = String(b.email || '').trim().toLowerCase(); if (!/@/.test(em)) throw Object.assign(new Error('E-mail inválido'), { status: 400 });
    let lic = store.find('licenses', l => l.email === em && l.status !== 'revoked'); const now = Date.now();
    if (!lic) lic = { key: L.newKey(), email: em, createdAt: now, devices: [], orders: [], provider: 'manual', renews: false, plan: days > 60 ? 'year' : 'month' };
    lic.status = 'active'; lic.expiresAt = Math.max(lic.expiresAt || 0, now) + days * 864e5; await store.put('licenses', lic.key, lic); await store.event('grant', { license: lic.key, days }); J(res, 200, { license: pubLic(lic) }); },
  'POST /api/admin/revoke': async (req, res) => { admin(req); const b = await body(req); const l = await store.update('licenses', String(b.key), x => { x.status = b.restore ? 'active' : 'revoked'; }); if (!l) throw Object.assign(new Error('Licença não encontrada'), { status: 404 }); await store.event(b.restore ? 'restore' : 'revoke', { license: l.key }); J(res, 200, { license: pubLic(l) }); }
};

const PAGES = { '/favicon.ico': 'favicon.svg', '/': 'index.html', '/comprar': 'comprar.html', '/sucesso': 'sucesso.html', '/conta': 'conta.html', '/download': 'download.html', '/admin': 'admin.html', '/termos': 'termos.html' };
async function handle(req, res) {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname), q = Object.fromEntries(u.searchParams);
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (p.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const h = routes[req.method + ' ' + p]; if (!h) return J(res, 404, { error: 'Rota não encontrada' });
    try { await h(req, res, q); } catch (e) { if (!e.status) console.error('[erro]', p, e); if (!res.headersSent) J(res, e.status || 500, { error: e.status ? e.message : 'Erro interno' }); }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (p === '/app' || p === '/app/') { res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }); return res.end(appHtml()); }
  if (p === '/download/onoobi-agro-gps-pro.zip') { const z = packageZip(); res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': z.length, 'Content-Disposition': 'attachment; filename="ONOOBI_AgroGPSPro.zip"' }); return res.end(z); }
  let f = PAGES[p] || p.replace(/^\/+/, ''); const full = path.join(PUB, f);
  if (!full.startsWith(PUB + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404, { 'Content-Type': MIME['.html'] }); return res.end(fs.readFileSync(path.join(PUB, '404.html'))); }
  const ext = path.extname(full); res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400' }); fs.createReadStream(full).pipe(res);
}

async function main() {
  store = await new Store({ databaseUrl: env.DATABASE_URL, dataDir: env.DATA_DIR }).init(); keys = await L.loadKeys(store);
  billing = new Billing(store, keys, SITE);
  for (const n of ['stripe', 'mercadopago', 'paypal', 'zelle']) billing.use(n, require('./lib/pay/' + n)(billing));
  // licenças vencidas de pagamento único: nada a fazer (o token já tem validade); pedidos pendentes antigos expiram
  setInterval(async () => { const lim = Date.now() - 7 * 864e5; for (const o of store.list('orders')) if (o.status === 'pending' && o.createdAt < lim) await store.update('orders', o.id, x => { x.status = 'expired'; }); }, 3600e3).unref();
  http.createServer(handle).listen(PORT, () => console.log(`ONOOBI site em ${SITE} (porta ${PORT}) · dados: ${store.kind} · pagamentos: ${billing.enabledMethods().map(m => m.id).join(', ') || 'nenhum configurado'}`));
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { main };
