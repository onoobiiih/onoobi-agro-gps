'use strict';
/* Mercado Pago: assinatura no cartão (preapproval) e pagamento único por Pix/boleto/cartão (Checkout Pro).
   Variável: MP_ACCESS_TOKEN. Os avisos (webhooks) são conferidos consultando a própria API do Mercado Pago. */
const API = () => process.env.MP_API || 'https://api.mercadopago.com';
async function call(method, p, body) {
  const r = await fetch(API() + p, { method, headers: { Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN, 'Content-Type': 'application/json', 'X-Idempotency-Key': Math.random().toString(36).slice(2) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('Mercado Pago: ' + (j.message || r.status)); return j;
}
module.exports = billing => ({
  enabled: () => !!process.env.MP_ACCESS_TOKEN,
  async checkout(o) {
    const back = `${billing.site}/sucesso?o=${o.id}&s=${o.secret}`, title = o.plan === 'year' ? 'ONOOBI Plus — anual' : 'ONOOBI Plus — mensal';
    if (o.method === 'mp_card') {
      const p = await call('POST', '/preapproval', { reason: title, external_reference: o.id, payer_email: o.email, back_url: back, status: 'pending',
        auto_recurring: { frequency: o.plan === 'year' ? 12 : 1, frequency_type: 'months', transaction_amount: o.amount, currency_id: 'BRL' } });
      o.ext.preapproval = p.id; await billing.store.put('orders', o.id, o); return { redirect: p.init_point };
    }
    const pref = await call('POST', '/checkout/preferences', { items: [{ id: 'plus-' + o.plan, title, quantity: 1, unit_price: o.amount, currency_id: 'BRL' }], payer: { email: o.email }, external_reference: o.id,
      back_urls: { success: back, pending: back, failure: `${billing.site}/comprar?cancelado=1` }, auto_return: 'approved', notification_url: `${billing.site}/api/webhooks/mercadopago`, statement_descriptor: 'ONOOBI PLUS' });
    o.ext.preference = pref.id; await billing.store.put('orders', o.id, o); return { redirect: pref.init_point };
  },
  async webhook(raw, headers, query) {
    let b = {}; try { b = JSON.parse(raw || '{}'); } catch (e) {}
    const type = b.type || b.topic || query.type || query.topic, id = String((b.data && b.data.id) || query['data.id'] || query.id || '');
    if (!id) return { ok: true };
    if (type === 'payment') { const p = await call('GET', `/v1/payments/${id}`); if (p.status === 'approved' && p.external_reference && billing.store.get('orders', p.external_reference)) { const o = billing.store.get('orders', p.external_reference); if (o.method === 'mp_pix') await billing.markPaid(o.id, { providerRef: String(p.id) }); } }
    else if (/preapproval$/.test(type) && type !== 'subscription_authorized_payment') { const s = await call('GET', `/preapproval/${id}`); const o = s.external_reference && billing.store.get('orders', s.external_reference);
      if (s.status === 'authorized' && o) await billing.markPaid(o.id, { subRef: s.id, until: s.next_payment_date ? Date.parse(s.next_payment_date) : null });
      if (s.status === 'cancelled' || s.status === 'paused') await billing.stopRenewing('mp_card', s.id); }
    else if (type === 'subscription_authorized_payment') { const a = await call('GET', `/authorized_payments/${id}`); const ok = a.status === 'processed' && (!a.payment || a.payment.status === 'approved');
      if (ok && a.preapproval_id) { const s = await call('GET', `/preapproval/${a.preapproval_id}`); const lic = billing.licenseBySub('mp_card', a.preapproval_id);
        if (lic) await billing.renew('mp_card', a.preapproval_id, s.next_payment_date ? Date.parse(s.next_payment_date) : null, 'mp' + id);
        else if (s.external_reference && billing.store.get('orders', s.external_reference)) await billing.markPaid(s.external_reference, { subRef: s.id, until: s.next_payment_date ? Date.parse(s.next_payment_date) : null }); } }
    return { ok: true };
  },
  async cancel(id) { await call('PUT', `/preapproval/${id}`, { status: 'cancelled' }); }
});
