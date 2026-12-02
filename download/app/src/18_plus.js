/* =====================================================================
   ONOOBI PLUS — licença assinada (Ed25519) emitida pelo site.
   Grátis: GPS, linhas, piloto semiautomático, cobertura, painel, monitor em 1 tela.
   Plus: várias telas, piloto automático total + automações, planejamento,
         relatórios, central multiplayer, rádio PX e assistente de voz.
   No simulador tudo fica liberado como demonstração.
   ===================================================================== */
const PLUS_FEATURES = {
  screens: ['Monitor em várias telas', 'Telas espelho em outros aparelhos, páginas extras e editor de páginas.'],
  pilot: ['Piloto automático total', 'Manobra automática na cabeceira e sequências de automação.'],
  plan: ['Planejamento e relatórios', 'Simulação de estratégias, relatórios de trabalho e central multiplayer.'],
  px: ['Rádio PX e assistente de voz', 'Rádio entre operadores, avisos falados e comandos por voz.']
};
const SITE = () => String((window.ONOOBI_SITE && window.ONOOBI_SITE.url) || S.siteUrl || 'https://onoobi-agro-gps.onrender.com').replace(/\/$/, '');
const b64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const Plus = {
  token: Store.get('plusToken', null), info: Store.get('plusInfo', null), checkedAt: Store.get('plusChecked', 0),
  demo() { return S.source === 'sim'; },
  active() { const i = this.info; return !!(i && i.exp > Date.now() && i.status !== 'revoked'); },
  has(f) { return this.demo() || this.active(); },
  pub() { return (window.ONOOBI_SITE && window.ONOOBI_SITE.pub) || Store.get('plusPub', null); },
  parse(t) { try { const [p] = String(t).split('.'); return JSON.parse(new TextDecoder().decode(b64u(p))); } catch (e) { return null; } },
  async verifyLocal(t) { // assinatura conferida no aparelho (precisa de https ou localhost)
    const pub = this.pub(); if (!pub || !(window.crypto && crypto.subtle)) return null;
    try { const [p, s] = String(t).split('.'), k = await crypto.subtle.importKey('raw', b64u(pub), { name: 'Ed25519' }, false, ['verify']); return await crypto.subtle.verify('Ed25519', k, b64u(s), new TextEncoder().encode(p)) ? this.parse(t) : false; } catch (e) { return null; }
  },
  async site(path, body) { const r = await fetch(SITE() + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Falha no site (' + r.status + ')'); return j; },
  set(token, info) {
    const was = this.active(); this.token = token; this.info = info; this.checkedAt = Date.now();
    Store.set('plusToken', token); Store.set('plusInfo', info); Store.set('plusChecked', this.checkedAt);
    if (S.source === 'bridge' && token && Link.token) Link.api('/api/plus', { token }).catch(() => {});
    if (was !== this.active()) { Bus.emit('plus'); render(); if (typeof dsRender === 'function' && DS.open) dsRender(); }
  },
  async accept(token, online) { // online: o site já validou
    let p = await this.verifyLocal(token); if (p === false) throw new Error('Licença com assinatura inválida');
    if (!p && online) p = this.parse(token); if (!p) throw new Error('Não foi possível conferir a licença agora');
    this.set(token, { key: p.k, email: p.m, exp: p.exp, renews: !!p.r, status: 'active' }); return this.info;
  },
  async activate(key) {
    if (!this.pub()) { const c = await this.site('/api/config'); if (c.publicKey) Store.set('plusPub', c.publicKey); }
    const r = await this.site('/api/license/activate', { key: String(key).trim().toUpperCase(), device: S.operator + ' · ' + (navigator.platform || 'aparelho') });
    return this.accept(r.token, true);
  },
  async refresh() {
    if (!this.token) return; try { const r = await this.site('/api/license/refresh', { token: this.token }); if (r.token) await this.accept(r.token, true); else if (r.status) this.set(this.token, Object.assign({}, this.info, { status: r.status, exp: r.exp || 0 })); } catch (e) { /* sem internet: mantém até vencer */ }
  },
  async fromBridge() { try { const r = await Link.api('/api/plus'); if (r.token && r.token !== this.token) { const p = await this.verifyLocal(r.token); if (p !== false) { const pp = p || this.parse(r.token); if (pp && pp.exp > Date.now()) { this.token = r.token; await this.accept(r.token, true).catch(() => {}); this.refresh(); } } } } catch (e) {} },
  clear() { this.set(null, null); },
  boot() {
    if (this.token) this.verifyLocal(this.token).then(p => { if (p === false) this.clear(); });
    Bus.on('conn', () => { if (S.source === 'bridge' && T.live) this.fromBridge(); });
    setInterval(() => { if (Date.now() - this.checkedAt > 6 * 3600e3) this.refresh(); }, 60e3); setTimeout(() => this.refresh(), 4000);
  }
};

/* ------------------------------ telas de bloqueio ------------------------------ */
function plusGateHTML(f) {
  const [t, d] = PLUS_FEATURES[f] || ['Recurso Plus', ''];
  return `<div class="card plus-gate"><div class="plus-lock"><svg class="i" viewBox="0 0 24 24"><path d="M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3"/></svg></div><span class="plus-tag">PLUS</span><h3>${esc(t)}</h3><p class="mut">${esc(d)}</p>
    <p class="mut" style="font-size:13px">No simulador você pode testar tudo. Conectado ao Farming Simulator 25, este recurso faz parte do ONOOBI Plus.</p>
    <div class="row"><a class="btn w" href="${SITE()}/#precos" target="_blank" rel="noopener">Conhecer o Plus</a><button class="btn" data-plusgo>Já tenho uma licença</button></div></div>`;
}
function bindGate(el) { const b = el.querySelector('[data-plusgo]'); if (b) b.onclick = () => { if (typeof DS !== 'undefined' && DS.open) dsClose(); go('menu', 'plus'); }; }
function plusSheet(f) { sheet('ONOOBI Plus', plusGateHTML(f), (el, close) => { const b = el.querySelector('[data-plusgo]'); if (b) b.onclick = () => { close(); if (DS.open) dsClose(); go('menu', 'plus'); }; }); }
function demoBadge(f) { return Plus.demo() && !Plus.active() ? `<div class="note plus-demo"><b>PLUS</b> · demonstração liberada no simulador. Conectado ao jogo, ${esc(PLUS_FEATURES[f][0].toLowerCase())} faz parte do Plus.</div>` : ''; }

function renderPlus(el) {
  const i = Plus.info, a = Plus.active(), d = i && i.exp ? new Date(i.exp).toLocaleDateString('pt-BR') : '';
  el.innerHTML = `<div class="cards c2"><div class="card"><span class="plus-tag">PLUS</span><h3>${a ? 'Plus ativo' : 'ONOOBI Plus'}</h3>
      ${a ? `<div class="kv"><span>Licença</span><span class="num">${esc(i.key || '')}</span></div><div class="kv"><span>Conta</span><span>${esc(i.email || '')}</span></div><div class="kv"><span>Válido até</span><span>${d}${i.renews ? ' · renova automaticamente' : ''}</span></div>
        <div class="row" style="margin-top:10px"><button class="btn" id="plR">Atualizar agora</button><a class="btn" href="${SITE()}/conta" target="_blank" rel="noopener">Minha conta</a><button class="btn" id="plX">Remover deste aparelho</button></div>`
      : `<p class="mut">Digite a chave que você recebeu depois da compra (formato ONB-XXXX-XXXX-XXXX-XXXX).</p><div class="field"><label>Chave da licença</label><input type="text" id="plK" placeholder="ONB-" autocomplete="off" style="text-transform:uppercase"></div>
        <div class="row"><button class="btn w" id="plA">Ativar</button><a class="btn" href="${SITE()}/#precos" target="_blank" rel="noopener">Comprar o Plus</a></div>`}
      ${S.source === 'bridge' ? '<p class="mut" style="font-size:12.5px;margin-top:10px">Ativando aqui, a licença também fica no serviço do PC e vale para as outras telas pareadas nele.</p>' : ''}
      ${Plus.demo() ? '<div class="note plus-demo" style="margin-top:10px">Você está no simulador: os recursos Plus estão liberados para teste.</div>' : ''}</div>
    <div class="card"><h3>O que o Plus libera</h3>${Object.values(PLUS_FEATURES).map(([t, d]) => `<div class="kv" style="align-items:flex-start"><span><b>${t}</b><br><small class="mut">${d}</small></span><span>${a || Plus.demo() ? '✓' : '🔒'}</span></div>`).join('')}
      <h3 style="margin-top:14px">Sempre grátis</h3><p class="mut">GPS com todas as linhas (A-B, A+, curva, contorno, pivô), piloto semiautomático, cobertura e falhas, cabeceiras, reconhecimento do equipamento, painel de comando e monitor de cabine em uma tela.</p></div></div>`;
  const A = $('#plA', el); if (A) A.onclick = async () => { A.disabled = true; A.textContent = 'Ativando…'; try { await Plus.activate($('#plK', el).value); toast('Plus ativado'); renderPlus(el); } catch (e) { toast(e.message, 'warn', 6000); A.disabled = false; A.textContent = 'Ativar'; } };
  const R = $('#plR', el); if (R) R.onclick = async () => { await Plus.refresh(); renderPlus(el); toast('Licença conferida'); };
  const X = $('#plX', el); if (X) X.onclick = () => confirmUI('Remover a licença deste aparelho? Você pode ativar de novo com a mesma chave.', () => { Plus.clear(); renderPlus(el); });
}

/* ------------------------------ aplica os bloqueios ------------------------------ */
function installPlus() {
  SUBS.menu.unshift(['plus', 'Plus']); RENDER.menu.plus = renderPlus;
  const gate = (a, s, f) => { const orig = RENDER[a][s]; RENDER[a][s] = el => { if (!Plus.has(f)) { el.innerHTML = plusGateHTML(f); bindGate(el); return; } orig(el); const b = demoBadge(f); if (b) el.insertAdjacentHTML('afterbegin', b); }; };
  gate('ops', 'plan', 'plan'); gate('ops', 'reports', 'plan'); gate('ops', 'central', 'plan'); gate('ops', 'auto', 'pilot'); gate('radio', 'px', 'px'); gate('radio', 'ai', 'px');
  const mode = G.mode; G.mode = function () { const m = mode.call(this); return m === PILOT_MODES.auto && !Plus.has('pilot') ? PILOT_MODES.semi : m; };
  const tick = Auto.tick; Auto.tick = function (dt) { if (!Plus.has('pilot')) return; return tick.call(this, dt); };
  const speak = PX.speak; PX.speak = function (t) { if (!Plus.has('px')) return; return speak.call(this, t); };
  SCHEMA.pilotMode.after = (() => { const prev = SCHEMA.pilotMode.after; return () => { if (S.pilotMode === 'auto' && !Plus.has('pilot')) plusSheet('pilot'); if (prev) prev(); }; })();
  // monitor: editor de páginas e manobra automática pelo atalho
  const ed = dsEditPage; dsEditPage = i => Plus.has('screens') ? ed(i) : plusSheet('screens');
  const act = dsAct; dsAct = (a, el) => { if (a === 'autoturn' && !Plus.has('pilot')) return plusSheet('pilot'); return act(a, el); };
  // várias telas: tela espelho exige Plus
  const mirrorGate = () => { let o = $('#plusMirror'); const need = Sync.mirror && !Plus.has('screens');
    if (need && !o) { o = document.createElement('div'); o.id = 'plusMirror'; o.className = 'plus-over'; o.innerHTML = plusGateHTML('screens') + '<p class="mut" style="text-align:center;margin-top:8px">Esta tela está como espelho de outra. Sem o Plus, use só uma tela por vez.</p>'; document.body.appendChild(o); bindGate(o); }
    else if (!need && o) o.remove(); };
  Bus.on('role', mirrorGate); Bus.on('plus', mirrorGate); setInterval(mirrorGate, 2000);
  Plus.boot();
}
