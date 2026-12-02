'use strict';
/* Stripe Checkout (assinatura mensal/anual) + webhooks assinados. Variáveis: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. */
const crypto = require('crypto');
const API = () => process.env.STRIPE_API || 'https://api.stripe.com';
const form = (o, pre = '', out = []) => { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}[${k}]` : k; if (v != null && typeof v === 'object') form(v, key, out); else if (v != null) out.push(encodeURIComponent(key) + '=' + encodeURIComponent(v)); } return out.join('&'); };
async function call(method, p, body) {
  const r = await fetch(API() + p, { method, headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' }, body: body ? form(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Stripe: ' + ((j.error && j.error.message) || r.status)); return j;
}
module.exports = billing => ({
  enabled: () => !!process.env.STRIPE_SECRET_KEY,
  async checkout(o) {
    const s = await call('POST', '/v1/checkout/sessions', {
      mode: 'subscription', customer_email: o.email, client_reference_id: o.id, metadata: { order_id: o.id }, subscription_data: { metadata: { order_id: o.id } }, allow_promotion_codes: 'true',
      line_items: { 0: { quantity: 1, price_data: { currency: o.currency.toLowerCase(), unit_amount: Math.round(o.amount * 100), recurring: { interval: o.plan }, product_data: { name: o.plan === 'year' ? 'ONOOBI Plus — anual' : 'ONOOBI Plus — mensal' } } } },
      success_url: `${billing.site}/sucesso?o=${o.id}&s=${o.secret}`, cancel_url: `${billing.site}/comprar?cancelado=1`
    });
    o.ext.session = s.id; await billing.store.put('orders', o.id, o); return { redirect: s.url };
  },
  verify(raw, header) { // Stripe-Signature: t=...,v1=...
    const sec = process.env.STRIPE_WEBHOOK_SECRET; if (!sec) throw new Error('STRIPE_WEBHOOK_SECRET não configurado');
    const parts = Object.fromEntries(String(header || '').split(',').map(x => x.split('=')).filter(x => x.length === 2).map(([k, v]) => [k, v]));
    const sigs = String(header || '').split(',').filter(x => x.startsWith('v1=')).map(x => x.slice(3));
    const exp = crypto.createHmac('sha256', sec).update(parts.t + '.' + raw).digest('hex');
    if (!parts.t || !sigs.some(s => s.length === exp.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(exp)))) throw new Error('assinatura inválida');
    if (Math.abs(Date.now() / 1000 - +parts.t) > 600) throw new Error('evento antigo');
    return JSON.parse(raw);
  },
  async webhook(raw, headers) {
    const ev = this.verify(raw, headers['stripe-signature']), d = ev.data && ev.data.object || {};
    if (ev.type === 'checkout.session.completed' && d.mode === 'subscription') {
      const oid = (d.metadata && d.metadata.order_id) || d.client_reference_id; if (oid && billing.store.get('orders', oid)) await billing.markPaid(oid, { subRef: d.subscription, providerRef: d.id });
    } else if (ev.type === 'invoice.paid' || ev.type === 'invoice.payment_succeeded') {
      const sub = d.subscription || (d.parent && d.parent.subscription_details && d.parent.subscription_details.subscription), line = d.lines && d.lines.data && d.lines.data[0];
      if (sub && d.billing_reason !== 'subscription_create') await billing.renew('stripe', sub, line && line.period ? line.period.end * 1000 : null, d.id);
    } else if (ev.type === 'customer.subscription.deleted' || (ev.type === 'customer.subscription.updated' && d.cancel_at_period_end)) await billing.stopRenewing('stripe', d.id);
    return { ok: true };
  },
  async cancel(subId) { await call('POST', `/v1/subscriptions/${subId}`, { cancel_at_period_end: 'true' }); }
});
