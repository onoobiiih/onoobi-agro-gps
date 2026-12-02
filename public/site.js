/* ONOOBI — utilidades comuns do site */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (v, cur) => new Intl.NumberFormat(cur === 'BRL' ? 'pt-BR' : 'en-US', { style: 'currency', currency: cur }).format(v);
const dateBR = t => t ? new Date(t).toLocaleDateString('pt-BR') : '—';
const METHOD_NAMES = { stripe: 'Cartão (Stripe)', mp_card: 'Mercado Pago — cartão', mp_pix: 'Mercado Pago — Pix/boleto', paypal: 'PayPal', venmo: 'Venmo', zelle: 'Zelle', manual: 'Cortesia' };
const STATUS_NAMES = { pending: 'aguardando pagamento', awaiting: 'aguardando conferência', paid: 'pago', failed: 'falhou', expired: 'expirado', rejected: 'recusado', active: 'ativa', revoked: 'desativada', cancelled: 'cancelada' };
async function api(path, body, headers = {}) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Falha (' + r.status + ')'); return j;
}
let CONFIG = null; const config = async () => CONFIG || (CONFIG = await api('/api/config'));
function chrome() {
  const here = location.pathname;
  if (!document.querySelector('link[rel=icon]')) document.head.insertAdjacentHTML('beforeend', '<link rel="icon" href="/favicon.svg">');
  document.body.insertAdjacentHTML('afterbegin', `<header class="nav"><div class="wrap"><a class="logo" href="/"><b>O</b><span>ONOOBI<small>AGRO GPS PRO</small></span></a>
    <button class="burger" aria-label="Menu">☰</button><nav>
    <a href="/#recursos">Recursos</a><a href="/#telas">Telas</a><a href="/#precos">Preços</a><a href="/download">Download</a><a href="/conta">Minha conta</a><a href="/app" target="_blank" rel="noopener">Testar agora</a><a class="cta" href="/comprar">Assinar o Plus</a></nav></div></header>`);
  document.body.insertAdjacentHTML('beforeend', `<footer><div class="wrap"><div><a class="logo" href="/"><b>O</b><span>ONOOBI<small>AGRO GPS PRO</small></span></a>
    <small>Mod e aplicativo independentes para Farming Simulator 25. Não é afiliado à GIANTS Software nem a fabricantes de máquinas ou de monitores agrícolas. Farming Simulator é marca da GIANTS Software.</small></div>
    <div><a href="/download">Download</a><a href="/comprar">Plus</a><a href="/conta">Minha conta</a><a href="/termos">Termos e privacidade</a><small>© ${new Date().getFullYear()} ONOOBI</small></div></div></footer>`);
  $('.burger').onclick = () => $('.nav nav').classList.toggle('open');
  $$('.nav nav a').forEach(a => { if (a.getAttribute('href') === here && !a.classList.contains('cta')) a.style.background = 'rgba(0,0,0,.18)'; });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 }) : null;
  $$('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));
}
document.addEventListener('DOMContentLoaded', chrome);
