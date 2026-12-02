'use strict';
/* E-mail opcional pelo Resend (RESEND_API_KEY + MAIL_FROM). Sem chave, nada é enviado: a chave aparece na página de sucesso e em "Minha conta". */
async function sendMail(to, subject, html) {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM; if (!key || !from || !to) return false;
  try { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html }) }); return r.ok; } catch (e) { return false; }
}
module.exports = { sendMail };
