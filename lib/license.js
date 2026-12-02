'use strict';
/* Licenças: chave legível (ONB-XXXX-XXXX-XXXX-XXXX) + token assinado Ed25519 conferido pelo app. */
const crypto = require('crypto');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const DAY = 864e5, GRACE = 3 * DAY;
const PERIOD = { month: 31 * DAY, year: 366 * DAY };

function newKey() { const r = crypto.randomBytes(16); let s = ''; for (let i = 0; i < 16; i++) s += ALPHA[r[i] % 32]; return 'ONB-' + s.match(/.{4}/g).join('-'); }
function newId(p) { return p + '_' + crypto.randomBytes(9).toString('base64url'); }

async function loadKeys(store) {
  // Prioridade: variável LICENSE_PRIVATE_KEY (PEM). Senão, gera uma vez e guarda no banco.
  let pem = process.env.LICENSE_PRIVATE_KEY ? process.env.LICENSE_PRIVATE_KEY.replace(/\\n/g, '\n') : null;
  if (!pem) { const s = store.get('settings', 'licenseKey'); if (s) pem = s.pem; }
  if (!pem) { const { privateKey } = crypto.generateKeyPairSync('ed25519'); pem = privateKey.export({ type: 'pkcs8', format: 'pem' }); await store.put('settings', 'licenseKey', { pem, created: Date.now() }); }
  const priv = crypto.createPrivateKey(pem), pub = crypto.createPublicKey(priv), raw = pub.export({ format: 'der', type: 'spki' }).subarray(-32);
  return { priv, pub, publicRaw: b64u(raw) };
}
function sign(keys, payload) { const p = b64u(JSON.stringify(payload)); return p + '.' + b64u(crypto.sign(null, Buffer.from(p), keys.priv)); }
function verify(keys, token) {
  try { const [p, s] = String(token).split('.'); if (!crypto.verify(null, Buffer.from(p), keys.pub, Buffer.from(s, 'base64url'))) return null; return JSON.parse(Buffer.from(p, 'base64url').toString()); } catch (e) { return null; }
}
const maskEmail = e => { const [u, d] = String(e || '').split('@'); return d ? (u.slice(0, 2) + '•••@' + d) : ''; };
function tokenFor(keys, lic) { return sign(keys, { k: lic.key, m: maskEmail(lic.email), p: 'plus', exp: lic.expiresAt, r: !!lic.renews, iat: Date.now() }); }

module.exports = { newKey, newId, loadKeys, sign, verify, tokenFor, maskEmail, PERIOD, GRACE, DAY };
