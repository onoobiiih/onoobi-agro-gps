'use strict';
/* Regras de venda: preços, pedidos, ativação e renovação de licenças. Os provedores de pagamento chamam estas funções. */
const crypto = require('crypto');
const L = require('./license');
const { sendMail } = require('./mail');
const env = process.env, num = (k, d) => (env[k] != null && env[k] !== '' && !isNaN(+env[k])) ? +env[k] : d;

const PRICES = () => ({ BRL: { month: num('PRICE_BRL_MONTH', 19.9), year: num('PRICE_BRL_YEAR', 179.9) }, USD: { month: num('PRICE_USD_MONTH', 4.99), year: num('PRICE_USD_YEAR', 44.99) } });
const fmtMoney = (v, cur) => new Intl.NumberFormat(cur === 'BRL' ? 'pt-BR' : 'en-US', { style: 'currency', currency: cur }).format(v);
const PLAN_NAME = { month: 'ONOOBI Plus — mensal', year: 'ONOOBI Plus — anual' };

class Billing {
  constructor(store, keys, siteUrl) { this.store = store; this.keys = keys; this.site = siteUrl; this.providers = {}; }
  use(name, p) { this.providers[name] = p; }
  enabledMethods() {
    const out = []; const P = this.providers;
    if (P.stripe && P.stripe.enabled()) out.push({ id: 'stripe', name: 'Cartão (Stripe)', note: 'Crédito/débito, Apple Pay e Google Pay · renova automaticamente', currencies: ['BRL', 'USD'], renews: true });
    if (P.mercadopago && P.mercadopago.enabled()) { out.push({ id: 'mp_card', name: 'Mercado Pago — cartão', note: 'Assinatura no cartão · renova automaticamente', currencies: ['BRL'], renews: true }); out.push({ id: 'mp_pix', name: 'Mercado Pago — Pix ou boleto', note: 'Paga o período de uma vez · sem renovação automática', currencies: ['BRL'], renews: false }); }
    if (P.paypal && P.paypal.enabled()) { out.push({ id: 'paypal', name: 'PayPal', note: 'Assinatura PayPal · renova automaticamente', currencies: ['USD'], renews: true }); out.push({ id: 'venmo', name: 'Venmo', note: 'Somente EUA · paga o período de uma vez', currencies: ['USD'], renews: false }); }
    if (P.zelle && P.zelle.enabled()) out.push({ id: 'zelle', name: 'Zelle', note: 'Somente EUA · envio pelo app do banco, liberado após conferência', currencies: ['USD'], renews: false });
    return out;
  }
  async createOrder({ email, plan, method, currency }) {
    email = String(email || '').trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw Object.assign(new Error('E-mail inválido'), { status: 400 });
    if (!['month', 'year'].includes(plan)) throw Object.assign(new Error('Plano inválido'), { status: 400 });
    const m = this.enabledMethods().find(x => x.id === method); if (!m) throw Object.assign(new Error('Forma de pagamento indisponível'), { status: 400 });
    if (!m.currencies.includes(currency)) currency = m.currencies[0];
    const amount = PRICES()[currency][plan];
    const o = { id: L.newId('ord'), secret: crypto.randomBytes(12).toString('base64url'), code: 'ONB' + crypto.randomBytes(3).toString('hex').toUpperCase(), email, plan, method, currency, amount, renews: m.renews, status: 'pending', createdAt: Date.now(), ext: {} };
    await this.store.put('orders', o.id, o); await this.store.event('order', { order: o.id, method, plan, email });
    return o;
  }
  licenseByKey(key) { return this.store.get('licenses', String(key || '').trim().toUpperCase()); }
  licenseBySub(provider, ref) { return this.store.find('licenses', l => l.provider === provider && l.subRef === ref); }
  /* Pedido pago: cria ou estende a licença do e-mail. until = fim do período (ms) informado pelo provedor. */
  async markPaid(orderId, { until, subRef, providerRef } = {}) {
    const o = this.store.get('orders', orderId); if (!o) throw new Error('Pedido não encontrado: ' + orderId);
    if (o.status === 'paid') return this.store.get('licenses', o.licenseKey);
    const now = Date.now(); let lic = o.licenseKey ? this.store.get('licenses', o.licenseKey) : null;
    if (!lic) lic = this.store.find('licenses', l => l.email === o.email && l.status !== 'revoked');
    const base = lic && lic.expiresAt > now ? lic.expiresAt : now;
    const exp = Math.max(base + L.PERIOD[o.plan], until ? until + L.GRACE : 0); // nunca menos que o período pago
    if (!lic) lic = { key: L.newKey(), email: o.email, createdAt: now, devices: [], orders: [] };
    Object.assign(lic, { status: 'active', expiresAt: exp, plan: o.plan, provider: o.method, renews: !!o.renews, subRef: subRef || (o.renews ? lic.subRef : lic.subRef) || null });
    if (!lic.orders.includes(o.id)) lic.orders.push(o.id);
    await this.store.put('licenses', lic.key, lic);
    Object.assign(o, { status: 'paid', paidAt: now, licenseKey: lic.key }); if (subRef) o.ext.subRef = subRef; if (providerRef) o.ext.ref = providerRef;
    await this.store.put('orders', o.id, o); await this.store.event('paid', { order: o.id, license: lic.key, method: o.method });
    this.mailLicense(lic, o).catch(() => {});
    return lic;
  }
  /* Renovação de assinatura: estende até o fim do novo período. */
  async renew(provider, subRef, until, ref) {
    const lic = this.licenseBySub(provider, subRef); if (!lic) return null;
    const exp = Math.max(lic.expiresAt, (until || Date.now() + L.PERIOD[lic.plan || 'month']) + L.GRACE);
    if (ref && (lic.payRefs || []).includes(ref)) return lic;
    lic.payRefs = (lic.payRefs || []).concat(ref ? [ref] : []).slice(-50);
    Object.assign(lic, { expiresAt: exp, status: lic.status === 'revoked' ? 'revoked' : 'active', renews: true }); await this.store.put('licenses', lic.key, lic);
    await this.store.event('renew', { license: lic.key, provider, until: exp }); return lic;
  }
  async stopRenewing(provider, subRef) { const lic = this.licenseBySub(provider, subRef); if (!lic) return null; lic.renews = false; await this.store.put('licenses', lic.key, lic); await this.store.event('cancel', { license: lic.key, provider }); return lic; }
  async cancel(lic) { const p = { stripe: 'stripe', mp_card: 'mercadopago', paypal: 'paypal' }[lic.provider]; if (!p || !lic.subRef || !lic.renews) throw Object.assign(new Error('Esta licença não tem renovação automática para cancelar'), { status: 400 }); await this.providers[p].cancel(lic.subRef); return this.stopRenewing(lic.provider, lic.subRef); }
  async mailLicense(lic, o) {
    const exp = new Date(lic.expiresAt).toLocaleDateString('pt-BR');
    return sendMail(lic.email, 'Sua licença ONOOBI Plus', `<div style="font-family:system-ui,Arial;max-width:520px"><h2 style="color:#367c2b">ONOOBI Plus ativo</h2><p>Obrigado pela compra (${PLAN_NAME[o.plan]}).</p><p>Sua chave:</p><p style="font:700 20px monospace;background:#f6f4e8;padding:12px;border-radius:6px">${lic.key}</p><p>Válida até <b>${exp}</b>${lic.renews ? ' e renova automaticamente' : ''}.</p><p>No app: <b>Menu › Plus</b> › cole a chave › Ativar.</p><p><a href="${this.site}/conta">Minha conta</a> · <a href="${this.site}/download">Baixar o app</a></p></div>`);
  }
}
module.exports = { Billing, PRICES, PLAN_NAME, fmtMoney };
