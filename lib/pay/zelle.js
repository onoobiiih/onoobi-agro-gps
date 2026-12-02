'use strict';
/* Zelle não tem integração para sites: o cliente envia pelo app do banco com o código do pedido e o administrador confirma no painel.
   Variáveis: ZELLE_RECIPIENT (e-mail ou telefone cadastrado no Zelle) e ZELLE_NAME (nome que aparece para quem paga). */
module.exports = billing => ({
  enabled: () => !!process.env.ZELLE_RECIPIENT,
  async checkout(o) { return { zelle: { recipient: process.env.ZELLE_RECIPIENT, name: process.env.ZELLE_NAME || '', amount: o.amount.toFixed(2), code: o.code, orderId: o.id, secret: o.secret } }; }
});
