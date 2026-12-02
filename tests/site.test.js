'use strict';
/* Testes de ponta a ponta do site com as APIs de pagamento simuladas (nenhuma chamada sai para a internet).
   Rode: npm test   (com TEST_DATABASE_URL=postgres://... testa também o PostgreSQL) */
const test = require('node:test'), assert = require('node:assert'), http = require('http'), crypto = require('crypto'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');

const M = { ext: {}, amount: null, calls: [] };
function mock() {
  return http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => {
    const j = o => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); }, u = req.url.split('?')[0], body = b ? (() => { try { return JSON.parse(b); } catch (e) { return Object.fromEntries(new URLSearchParams(b)); } })() : {};
    M.calls.push(req.method + ' ' + u);
    // Stripe
    if (u === '/v1/checkout/sessions') { M.ext.stripe = body['client_reference_id']; return j({ id: 'cs_1', url: 'https://stripe.test/pay/cs_1' }); }
    if (u.startsWith('/v1/subscriptions/')) return j({ id: 'sub_1', cancel_at_period_end: true });
    // Mercado Pago
    if (u === '/preapproval' && req.method === 'POST') { M.ext.pre = body.external_reference; return j({ id: 'pre_1', init_point: 'https://mp.test/sub' }); }
    if (u === '/preapproval/pre_1' && req.method === 'GET') return j({ id: 'pre_1', status: M.preStatus || 'authorized', external_reference: M.ext.pre, next_payment_date: new Date(Date.now() + 30 * 864e5).toISOString() });
    if (u === '/preapproval/pre_1' && req.method === 'PUT') { M.preStatus = 'cancelled'; return j({ id: 'pre_1', status: 'cancelled' }); }
    if (u === '/checkout/preferences') { M.ext.pix = body.external_reference; return j({ id: 'pref_1', init_point: 'https://mp.test/pix' }); }
    if (u === '/v1/payments/pay_1') return j({ id: 'pay_1', status: 'approved', external_reference: M.ext.pix });
    if (u === '/authorized_payments/ap_1') return j({ id: 'ap_1', preapproval_id: 'pre_1', status: 'processed', payment: { status: 'approved' } });
    // PayPal
    if (u === '/v1/oauth2/token') return j({ access_token: 'tok', expires_in: 3600 });
    if (u === '/v1/catalogs/products') return j({ id: 'PROD1' });
    if (u === '/v1/billing/plans') return j({ id: /mensal/.test(body.name) ? 'P-MONTH' : 'P-YEAR' });
    if (u === '/v1/billing/subscriptions/I-SUB1') return j({ id: 'I-SUB1', status: 'ACTIVE', custom_id: M.ext.pp, plan_id: M.ppPlan || 'P-MONTH', billing_info: { next_billing_time: new Date(Date.now() + 31 * 864e5).toISOString() } });
    if (u === '/v2/checkout/orders' && req.method === 'POST') return j({ id: 'PPO1' });
    if (u === '/v2/checkout/orders/PPO1/capture') return j({ id: 'PPO1', status: 'COMPLETED', purchase_units: [{ payments: { captures: [{ id: 'CAP1', status: 'COMPLETED', amount: { currency_code: 'USD', value: M.amount } }] } }] });
    res.writeHead(404); res.end('{}');
  }); });
}

async function boot(extraEnv) {
  const srv = mock(); await new Promise(r => srv.listen(0, r)); const mp = srv.address().port, base = `http://127.0.0.1:${mp}`;
  const port = 20000 + Math.floor(Math.random() * 20000), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'onoobi-'));
  const env = Object.assign({}, process.env, { PORT: port, SITE_URL: `http://127.0.0.1:${port}`, DATA_DIR: dir, ADMIN_PASSWORD: 'segredo-admin', STRIPE_SECRET_KEY: 'sk_test', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_API: base, MP_ACCESS_TOKEN: 'mp', MP_API: base, PAYPAL_CLIENT_ID: 'cid', PAYPAL_SECRET: 'sec', PAYPAL_API: base, ZELLE_RECIPIENT: 'pay@onoobi.test', ZELLE_NAME: 'ONOOBI', DATABASE_URL: '' }, extraEnv);
  const ch = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] }); let log = ''; ch.stdout.on('data', d => log += d); ch.stderr.on('data', d => log += d);
  for (let i = 0; i < 50 && !/ONOOBI site em/.test(log); i++) await new Promise(r => setTimeout(r, 100));
  assert.match(log, /ONOOBI site em/, log);
  const U = `http://127.0.0.1:${port}`, call = async (p, b, h = {}) => { const r = await fetch(U + p, { method: b !== undefined ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: b !== undefined ? (typeof b === 'string' ? b : JSON.stringify(b)) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch (e) { j = t; } return { status: r.status, body: j, headers: r.headers }; };
  return { U, call, stop: () => { ch.kill(); srv.close(); }, log: () => log };
}
const stripeSig = (payload, secret = 'whsec_test') => { const t = Math.floor(Date.now() / 1000); return `t=${t},v1=` + crypto.createHmac('sha256', secret).update(t + '.' + payload).digest('hex'); };

function suite(name, extraEnv) {
  test(name, async t => {
    const S = await boot(extraEnv); t.after(S.stop); const { call } = S;
    let adminT;
    await t.test('páginas, app e pacote', async () => {
      for (const p of ['/', '/comprar', '/conta', '/download', '/sucesso', '/admin', '/termos', '/site.css', '/site.js', '/img/monitor-orientacao.webp']) assert.equal((await call(p)).status, 200, p);
      assert.equal((await call('/nao-existe')).status, 404); assert.equal((await call('/../server.js')).status, 404);
      const app = await call('/app'); assert.match(app.body, /window\.ONOOBI_SITE=\{"url":"http:\/\/127\.0\.0\.1:\d+","pub":"[\w-]{43}"\}/);
      const z = await fetch(S.U + '/download/onoobi-agro-gps-pro.zip'); assert.equal(z.status, 200); const buf = Buffer.from(await z.arrayBuffer()); assert.equal(buf.readUInt32LE(0), 0x04034b50); assert.ok(buf.length > 300000);
      const tmp = path.join(os.tmpdir(), 'onoobi-dl.zip'); fs.writeFileSync(tmp, buf); const list = require('child_process').execSync('unzip -l ' + tmp).toString(); assert.match(list, /ONOOBI_AgroGPSPro\/bridge\/app\/index\.html/); assert.match(list, /FS25_AgroNavPro\.zip/);
      const html = require('child_process').execSync(`unzip -p ${tmp} ONOOBI_AgroGPSPro/bridge/app/index.html`).toString(); assert.match(html, /ONOOBI_SITE/);
    });
    const cfg = (await call('/api/config')).body;
    await t.test('config lista as 6 formas de pagamento', () => { assert.deepEqual(cfg.methods.map(m => m.id), ['stripe', 'mp_card', 'mp_pix', 'paypal', 'venmo', 'zelle']); assert.equal(cfg.prices.BRL.month, 19.9); });
    await t.test('Stripe: checkout + webhook assinado + renovação + cancelamento', async () => {
      const r = await call('/api/checkout', { email: 'Ana@Teste.com', plan: 'month', method: 'stripe', currency: 'BRL' }); assert.equal(r.status, 200); assert.equal(r.body.redirect, 'https://stripe.test/pay/cs_1');
      const ev = JSON.stringify({ type: 'checkout.session.completed', data: { object: { id: 'cs_1', mode: 'subscription', subscription: 'sub_1', client_reference_id: r.body.order, metadata: { order_id: r.body.order } } } });
      assert.equal((await call('/api/webhooks/stripe', ev, { 'stripe-signature': stripeSig(ev, 'errado') })).status, 400, 'assinatura falsa recusada');
      assert.equal((await call('/api/webhooks/stripe', ev, { 'stripe-signature': stripeSig(ev) })).status, 200);
      const o = (await call(`/api/order?o=${r.body.order}&s=${r.body.secret}`)).body; assert.equal(o.status, 'paid'); assert.match(o.licenseKey, /^ONB-(\w{4}-){3}\w{4}$/);
      assert.equal((await call(`/api/order?o=${r.body.order}&s=errado`)).status, 404, 'segredo do pedido protege a chave');
      const end = Math.floor(Date.now() / 1000) + 62 * 86400, inv = JSON.stringify({ type: 'invoice.paid', data: { object: { id: 'in_2', subscription: 'sub_1', billing_reason: 'subscription_cycle', lines: { data: [{ period: { end } }] } } } });
      await call('/api/webhooks/stripe', inv, { 'stripe-signature': stripeSig(inv) });
      const acc = (await call('/api/account', { email: 'ana@teste.com', key: o.licenseKey })).body; assert.ok(acc.license.expiresAt >= end * 1000, 'renovação estendeu'); assert.equal(acc.license.renews, true);
      assert.equal((await call('/api/account', { email: 'outra@teste.com', key: o.licenseKey })).status, 404);
      const c = await call('/api/account/cancel', { email: 'ana@teste.com', key: o.licenseKey }); assert.equal(c.body.license.renews, false); assert.ok(M.calls.includes('POST /v1/subscriptions/sub_1'));
    });
    let key;
    await t.test('Mercado Pago: assinatura no cartão, pagamento recorrente e Pix', async () => {
      const r = await call('/api/checkout', { email: 'bia@teste.com', plan: 'year', method: 'mp_card', currency: 'BRL' }); assert.equal(r.body.redirect, 'https://mp.test/sub');
      await call('/api/webhooks/mercadopago', JSON.stringify({ type: 'subscription_preapproval', data: { id: 'pre_1' } }));
      const o = (await call(`/api/order?o=${r.body.order}&s=${r.body.secret}`)).body; assert.equal(o.status, 'paid'); assert.equal(o.amount, 179.9); key = o.licenseKey;
      await call('/api/webhooks/mercadopago?type=subscription_authorized_payment&data.id=ap_1', '{}'); // renovação
      const p = await call('/api/checkout', { email: 'caio@teste.com', plan: 'month', method: 'mp_pix', currency: 'USD' }); assert.equal(p.body.redirect, 'https://mp.test/pix');
      await call('/api/webhooks/mercadopago', JSON.stringify({ type: 'payment', data: { id: 'pay_1' } }));
      const po = (await call(`/api/order?o=${p.body.order}&s=${p.body.secret}`)).body; assert.equal(po.status, 'paid'); assert.equal(po.currency, 'BRL', 'Pix força reais'); assert.equal(po.renews, false);
    });
    await t.test('PayPal assinatura e Venmo: só libera depois de conferir na API', async () => {
      const r = await call('/api/checkout', { email: 'dan@teste.com', plan: 'month', method: 'paypal', currency: 'USD' }); assert.equal(r.body.paypal.planId, 'P-MONTH'); M.ext.pp = 'outro';
      assert.notEqual((await call('/api/paypal/subscription', { o: r.body.order, s: r.body.secret, subscriptionId: 'I-SUB1' })).status, 200, 'custom_id diferente é recusado');
      M.ext.pp = r.body.order; const ok = await call('/api/paypal/subscription', { o: r.body.order, s: r.body.secret, subscriptionId: 'I-SUB1' }); assert.equal(ok.status, 200); assert.match(ok.body.licenseKey, /^ONB-/);
      const v = await call('/api/checkout', { email: 'eve@teste.com', plan: 'year', method: 'venmo', currency: 'USD' }); assert.equal(v.body.paypal.flow, 'venmo');
      const id = (await call('/api/paypal/order', { o: v.body.order, s: v.body.secret })).body.id; assert.equal(id, 'PPO1');
      M.amount = '1.00'; assert.notEqual((await call('/api/paypal/capture', { o: v.body.order, s: v.body.secret, id })).status, 200, 'valor errado é recusado');
      M.amount = '44.99'; const cap = await call('/api/paypal/capture', { o: v.body.order, s: v.body.secret, id }); assert.equal(cap.status, 200);
    });
    await t.test('Zelle: pedido, aviso de envio e confirmação no admin', async () => {
      const r = await call('/api/checkout', { email: 'fay@teste.com', plan: 'month', method: 'zelle', currency: 'USD' }); assert.equal(r.body.zelle.recipient, 'pay@onoobi.test'); assert.equal(r.body.zelle.amount, '4.99'); assert.match(r.body.zelle.code, /^ONB[0-9A-F]{6}$/);
      await call('/api/zelle/sent', { o: r.body.order, s: r.body.secret, sender: 'Fay B' }); assert.equal((await call(`/api/order?o=${r.body.order}&s=${r.body.secret}`)).body.status, 'awaiting');
      assert.equal((await call('/api/admin/data')).status, 401); assert.equal((await call('/api/admin/login', { password: 'x' })).status, 401);
      adminT = (await call('/api/admin/login', { password: 'segredo-admin' })).body.token; const H = { Authorization: 'Bearer ' + adminT };
      const d = (await call('/api/admin/data', undefined, H)).body; assert.equal(d.stats.awaiting, 1);
      await call('/api/admin/confirm', { order: r.body.order }, H); assert.equal((await call(`/api/order?o=${r.body.order}&s=${r.body.secret}`)).body.status, 'paid');
      const g = await call('/api/admin/grant', { email: 'amigo@teste.com', days: 10 }, H); assert.match(g.body.license.key, /^ONB-/);
    });
    await t.test('licença: ativar, renovar token, assinatura confere com a chave pública e revogação', async () => {
      const a = await call('/api/license/activate', { key: key.toLowerCase(), device: 'Tablet' }); assert.equal(a.status, 200);
      const [p, s] = a.body.token.split('.'), pub = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(cfg.publicKey, 'base64url')]), format: 'der', type: 'spki' });
      assert.ok(crypto.verify(null, Buffer.from(p), pub, Buffer.from(s, 'base64url')), 'token assinado com a chave pública publicada');
      const pl = JSON.parse(Buffer.from(p, 'base64url')); assert.equal(pl.k, key); assert.ok(pl.exp > Date.now() + 300 * 864e5); assert.match(pl.m, /^bi•••@teste\.com$/);
      assert.equal((await call('/api/license/activate', { key: 'ONB-AAAA-AAAA-AAAA-AAAA' })).status, 404);
      const tampered = Buffer.from(JSON.stringify(Object.assign(pl, { exp: 9e15 }))).toString('base64url') + '.' + s; assert.equal((await call('/api/license/refresh', { token: tampered })).status, 400);
      assert.ok((await call('/api/license/refresh', { token: a.body.token })).body.token);
      await call('/api/admin/revoke', { key }, { Authorization: 'Bearer ' + adminT });
      assert.equal((await call('/api/license/refresh', { token: a.body.token })).body.status, 'revoked'); assert.equal((await call('/api/license/activate', { key })).status, 403);
    });
    await t.test('entradas inválidas', async () => {
      assert.equal((await call('/api/checkout', { email: 'x', plan: 'month', method: 'stripe' })).status, 400);
      assert.equal((await call('/api/checkout', { email: 'a@b.co', plan: 'week', method: 'stripe' })).status, 400);
      assert.equal((await call('/api/checkout', { email: 'a@b.co', plan: 'month', method: 'bitcoin' })).status, 400);
      assert.equal((await call('/api/checkout', '{oops')).status, 400);
    });
  });
}
suite('site com arquivo JSON');
if (process.env.TEST_DATABASE_URL) suite('site com PostgreSQL', { DATABASE_URL: process.env.TEST_DATABASE_URL });
