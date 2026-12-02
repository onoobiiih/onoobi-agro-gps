'use strict';
/* PayPal: assinatura (renova sozinha) e Venmo (pagamento único, só EUA) pelo PayPal JS SDK.
   Variáveis: PAYPAL_CLIENT_ID, PAYPAL_SECRET, PAYPAL_ENV=live|sandbox. Planos criados automaticamente no primeiro uso. */
const API = () => process.env.PAYPAL_API || (process.env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
let tok = null;
async function token() {
  if (tok && tok.exp > Date.now()) return tok.v;
  const r = await fetch(API() + '/v1/oauth2/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(process.env.PAYPAL_CLIENT_ID + ':' + process.env.PAYPAL_SECRET).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('PayPal: falha na autenticação'); tok = { v: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 }; return tok.v;
}
async function call(method, p, body) {
  const r = await fetch(API() + p, { method, headers: { Authorization: 'Bearer ' + await token(), 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204) return {}; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('PayPal: ' + (j.message || j.name || r.status)); return j;
}
module.exports = billing => {
  const P = {
    enabled: () => !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_SECRET),
    async plans() {
      const prices = require('../billing').PRICES().USD, key = `paypalPlans_${process.env.PAYPAL_ENV || 'sandbox'}_${prices.month}_${prices.year}`;
      const s = billing.store.get('settings', key); if (s) return s;
      const prod = await call('POST', '/v1/catalogs/products', { name: 'ONOOBI Plus', type: 'SERVICE', category: 'SOFTWARE' });
      const mk = (interval, value) => call('POST', '/v1/billing/plans', { product_id: prod.id, name: 'ONOOBI Plus — ' + (interval === 'MONTH' ? 'mensal' : 'anual'), status: 'ACTIVE',
        billing_cycles: [{ frequency: { interval_unit: interval, interval_count: 1 }, tenure_type: 'REGULAR', sequence: 1, total_cycles: 0, pricing_scheme: { fixed_price: { value: value.toFixed(2), currency_code: 'USD' } } }],
        payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 } });
      const plans = { product: prod.id, month: (await mk('MONTH', prices.month)).id, year: (await mk('YEAR', prices.year)).id }; await billing.store.put('settings', key, plans); return plans;
    },
    async checkout(o) {
      const base = { clientId: process.env.PAYPAL_CLIENT_ID, orderId: o.id, secret: o.secret };
      if (o.method === 'venmo') return { paypal: Object.assign(base, { flow: 'venmo' }) };
      const pl = await P.plans(); return { paypal: Object.assign(base, { flow: 'subscription', planId: pl[o.plan] }) };
    },
    async subscriptionApproved(o, subId) { // conferido na API: não confiamos no navegador
      const s = await call('GET', `/v1/billing/subscriptions/${subId}`); const pl = await P.plans();
      if (s.custom_id !== o.id || s.plan_id !== pl[o.plan] || !['ACTIVE', 'APPROVED'].includes(s.status)) throw new Error('Assinatura PayPal não confere');
      return billing.markPaid(o.id, { subRef: s.id, until: s.billing_info && s.billing_info.next_billing_time ? Date.parse(s.billing_info.next_billing_time) : null });
    },
    async createOrder(o) { const r = await call('POST', '/v2/checkout/orders', { intent: 'CAPTURE', purchase_units: [{ reference_id: o.id, custom_id: o.id, description: o.plan === 'year' ? 'ONOOBI Plus — 1 ano' : 'ONOOBI Plus — 1 mês', amount: { currency_code: 'USD', value: o.amount.toFixed(2) } }] }); o.ext.ppOrder = r.id; await billing.store.put('orders', o.id, o); return r.id; },
    async capture(o, ppOrder) {
      if (o.ext.ppOrder !== ppOrder) throw new Error('Pedido PayPal não confere');
      const r = await call('POST', `/v2/checkout/orders/${ppOrder}/capture`); const cap = r.purchase_units && r.purchase_units[0].payments && r.purchase_units[0].payments.captures && r.purchase_units[0].payments.captures[0];
      if (r.status !== 'COMPLETED' || !cap || cap.status !== 'COMPLETED' || cap.amount.value !== o.amount.toFixed(2)) throw new Error('Pagamento não concluído');
      return billing.markPaid(o.id, { providerRef: cap.id });
    },
    async webhook(raw) {
      let e = {}; try { e = JSON.parse(raw); } catch (x) { return { ok: true }; } const r = e.resource || {};
      if (e.event_type === 'PAYMENT.SALE.COMPLETED' && r.billing_agreement_id) { const s = await call('GET', `/v1/billing/subscriptions/${r.billing_agreement_id}`); if (s.status === 'ACTIVE') await billing.renew('paypal', s.id, s.billing_info && s.billing_info.next_billing_time ? Date.parse(s.billing_info.next_billing_time) : null, r.id); }
      if (/BILLING\.SUBSCRIPTION\.(CANCELLED|SUSPENDED|EXPIRED)/.test(e.event_type || '') && r.id) { const s = await call('GET', `/v1/billing/subscriptions/${r.id}`); if (s.status !== 'ACTIVE') await billing.stopRenewing('paypal', s.id); }
      return { ok: true };
    },
    async cancel(id) { await call('POST', `/v1/billing/subscriptions/${id}/cancel`, { reason: 'Cancelado pelo cliente no site' }); }
  };
  return P;
};
