/* =====================================================================
   Central de operações (frota, ordens de serviço, transbordo) e Diagnóstico
   O controle direto de uma máquina fica restrito ao operador pareado na
   ponte daquela máquina; a central só distribui ordens e coordena.
   ===================================================================== */
const Ops = {
  snap: { fleet: [], orders: Store.get('simOrders', []), transfers: [] }, seen: new Set(Store.get('seenOrders', [])),
  role() { return S.source === 'sim' ? 'manager' : (Link.hello && Link.hello.role) || 'operator'; },
  onCentral(d) {
    this.snap = d;
    for (const o of d.orders || []) if (!this.seen.has(o.id) && (o.operator === S.operator || o.operator === '*') && o.status === 'enviada') { this.seen.add(o.id); Store.set('seenOrders', [...this.seen]); Alerts.push('info', `Nova ordem de serviço ${o.id}: ${o.op} no talhão ${o.field}.`, o.id, { cat: 'geral' }); }
    for (const t of d.transfers || []) if (!this.seen.has(t.id) && t.status === 'aberta' && t.from !== S.operator) { this.seen.add(t.id); Alerts.push('warn', `${t.from} solicita transbordo (${t.machine || ''}).`, t.id, { cat: 'transbordo', vars: {} }); }
    Bus.emit('central');
  },
  fleet() { // frota visível: central (multiplayer) ou máquinas da fazenda vistas pelo próprio jogo
    const c = (this.snap.fleet || []).filter(f => f.operator !== S.operator);
    if (c.length) return c.map(f => Object.assign({ h: f.h || 0 }, f));
    return T.others.map(o => Object.assign({ h: o.h || 0 }, o));
  },
  operators() { return [...new Set([...this.fleet().map(f => f.operator).filter(Boolean), ...PX.operators])]; },
  async order(o) {
    if (S.source === 'sim') { const n = Object.assign({ id: 'OS-' + Date.now().toString(36).toUpperCase(), status: 'enviada', at: Date.now(), by: S.operator }, o); this.snap.orders.unshift(n); Store.set('simOrders', this.snap.orders); Bus.emit('central'); toast('Ordem registrada (simulador: fica neste aparelho)'); return n; }
    try { const r = await Link.api('/api/central/order', o); toast(`Ordem ${r.id} enviada`); return r; } catch (e) { toast(e.message, 'warn'); }
  },
  async setOrder(id, status) {
    if (S.source === 'sim') { const o = this.snap.orders.find(x => x.id === id); if (o) { o.status = status; Store.set('simOrders', this.snap.orders); Bus.emit('central'); } return; }
    try { await Link.api('/api/central/orderstatus', { id, status }); } catch (e) { toast(e.message, 'warn'); }
  },
  async requestTransfer() {
    const v = T.vehicle; if (!v) return; const u = [v, ...T.impls].flatMap(o => o.fillUnits || []).find(f => f.cap > 0 && !/DIESEL|DEF|AIR|SEED|FERTIL|HERB/.test(f.type));
    const t = { machine: v.name, x: v.x, z: v.z, field: T.field.id, fill: u ? u.level / u.cap : null, text: 'Colheitadeira solicitando transbordo.' };
    if (S.source === 'sim') { this.snap.transfers = [Object.assign({ id: 'TB-' + Date.now().toString(36).toUpperCase(), status: 'aberta', at: Date.now(), from: S.operator }, t)].concat(this.snap.transfers || []); Bus.emit('central'); PX.sendText(t.text, 'auto'); return; }
    try { await Link.api('/api/central/transfer', t); } catch (e) { toast('Transbordo: ' + e.message, 'warn'); }
  },
  async setTransfer(id, status) {
    if (S.source === 'sim') { const t = (this.snap.transfers || []).find(x => x.id === id); if (t) { t.status = status; t.by = S.operator; Bus.emit('central'); } return; }
    try { await Link.api('/api/central/transferstatus', { id, status }); } catch (e) { toast(e.message, 'warn'); }
  }
};

/* ---------------------------- Diagnóstico ---------------------------- */
const Diag = {
  errors: [],
  appError(e) { this.errors.unshift({ at: Date.now(), msg: String(e && e.message || e) }); if (this.errors.length > 50) this.errors.pop(); if (S.source === 'bridge' && Link.connected) Link.api('/api/log', { level: 'error', msg: String(e && e.stack || e) }).catch(() => {}); },
  /* source: 'telemetria' (confirmado pelo jogo) | 'estimativa' (inferido pelo app) */
  run() {
    const out = [], v = T.vehicle, im = T.impl, st = Coverage.stats(), rec = (im.speed || 10) * G.mode().speedF;
    const add = (sev, title, cause, fix, source, action) => out.push({ sev, title, cause, fix, source, action });
    if (S.source === 'bridge' && !Link.connected) add('crit', 'Problema de conexão', 'O app não está conectado à ponte.', 'Verifique se a ponte está aberta no PC e se o celular está no mesmo Wi-Fi.', 'telemetria');
    else if (S.source === 'bridge' && !T.live) add('crit', 'Sem telemetria do jogo', 'A ponte responde, mas o mod não está enviando dados.', 'Ative o mod no savegame e entre em um veículo. Veja o log.txt do FS25 ([AgroNavPro]).', 'telemetria');
    else if (T.latency > 400) add('warn', 'Conexão lenta', `Latência de ${fmt(T.latency, 0)} ms.`, 'Aproxime o aparelho do roteador ou reduza a frequência de comando.', 'telemetria');
    if (!v) return out;
    if (T.emergency) add('crit', 'Parada de emergência ativa', 'Comando de emergência enviado.', 'Libere no painel de comando quando for seguro.', 'telemetria', ['Liberar', () => Auto.release()]);
    if (T.override) add('warn', 'Operação interrompida pelo volante', 'O operador mexeu no volante com o piloto ligado.', 'Reative o piloto quando quiser retomar.', 'telemetria');
    if (T.safeStop) add('warn', 'Estado seguro acionado no jogo', 'O mod parou de receber comandos do app.', 'Verifique a conexão e reative o piloto.', 'telemetria');
    if (!v.engineOn && v.caps.includes('engine')) add('warn', 'Motor desligado', 'O jogo informa motor parado.', 'Ligue o motor no painel de comando.', 'telemetria', ['Ligar motor', () => Remote.send('vehicle', 'engine', true, 'Ligar motor')]);
    if (im.id != null) {
      const working = G.pilot && G.state === 'line' && G.implInside && v.speed > 1.5;
      if (working && !im.lowered && Remote.has(im, 'lower')) add('crit', 'Implemento levantado durante o trabalho', 'O jogo informa o implemento levantado dentro da área útil.', 'Abaixe o implemento ou ative o levante automático.', 'telemetria', ['Abaixar', () => setImplLowered(true)]);
      if (im.lowered && Remote.has(im, 'turnOn') && !im.turnedOn && v.speed > 1) add('crit', `${im.opName === 'Plantio' ? 'Plantadeira' : 'Implemento'} desligado`, 'Abaixado, mas desligado no jogo: não está aplicando.', 'Ligue o implemento.', 'telemetria', ['Ligar', () => setImplOn(true)]);
      if (im.fold && !im.fold.unfolded && G.pilot) add('warn', 'Implemento dobrado', 'O jogo informa o implemento dobrado.', 'Desdobre antes de trabalhar.', 'telemetria', ['Desdobrar', () => implCmd('fold', true)]);
      for (const u of im.fillUnits || []) if (u.cap > 0 && u.level <= 0.5 && !/DIESEL|DEF|AIR/.test(u.type) && /plantio|semeadura|pulveriz|aduba|calc/.test(im.op)) add('crit', 'Reservatório vazio', `${u.title || u.type} zerado no jogo.`, 'Reabasteça o implemento.', 'telemetria');
      if (im.lowered && v.speed > rec * 1.15) add('warn', 'Velocidade acima da referência', `${fmt(v.speed, 1)} km/h para referência de ${fmt(rec, 0)} km/h.`, 'Reduza a velocidade de trabalho.', 'estimativa');
      if (im.lowered && v.speed > 0.5 && v.speed < rec * 0.6) add('info', 'Velocidade abaixo da referência', `${fmt(v.speed, 1)} km/h.`, 'Aumente a velocidade se as condições permitirem.', 'estimativa');
      if (S.opMode !== 'auto' && !Equip.compatibleOps().includes(S.opMode)) add('warn', 'Implemento incompatível com a operação escolhida', `${OPS[S.opMode].name} selecionada, mas o conjunto não a executa.`, 'Volte a operação para automático ou troque o implemento.', 'estimativa', ['Automático', () => { S.opMode = 'auto'; saveSettings(); deriveWorkTool(); }]);
      if (Math.abs(S.effWidthPct - 100) > 4 || G.spacing() > im.workWidth + 0.01) add('warn', 'Largura possivelmente mal configurada', `Passada ${fmt(G.spacing(), 2)} m para largura de ${fmt(im.workWidth, 2)} m no jogo.`, 'Volte a largura efetiva para 100% e ajuste a tolerância.', 'estimativa', ['100%', () => { S.effWidthPct = 100; saveSettings(); G.recalc(); syncSettingsUI(); }]);
    } else if (G.pilot) add('warn', 'Sem implemento de trabalho', 'Nenhum implemento com largura de trabalho foi reconhecido.', 'Acople um implemento no jogo.', 'telemetria');
    if (G.pattern && G.state === 'line' && G.aligned && Math.abs(G.xte) > 0.3 && !G.inDetour) add('warn', 'Desvio da linha', `${fmt(Math.abs(G.xte) * 100, 0)} cm fora da linha.`, 'Reduza a velocidade ou a sensibilidade; verifique o offset.', 'telemetria');
    if (st.coveredHa > 0.2 && st.overlapPct > 6) add('warn', 'Sobreposição excessiva', `${fmt(st.overlapPct, 1)}% da área trabalhada.`, 'Ligue o controle de seções e revise a tolerância de sobreposição.', 'estimativa');
    if (G.pilot && G.paused) add('info', 'Operação pausada', 'O piloto está em pausa.', 'Retome quando quiser.', 'telemetria', ['Retomar', () => G.togglePause()]);
    for (const r of Remote.recent.filter(r => !r.ok && Date.now() - r.at < 120000).slice(0, 3)) add('warn', `Comando não executado: ${r.label}`, r.msg || 'Recusado pelo jogo.', 'Verifique se o equipamento suporta a função e as condições no jogo.', 'telemetria');
    return out;
  }
};

/* ---------------------------- Relatórios ---------------------------- */
const Reports = {
  summary() {
    const st = Coverage.stats(), ses = G.session, v = T.vehicle || {}, hrs = ses.workTime / 3600, scores = G.passes.map(p => p.score);
    return { at: Date.now(), field: T.fieldId, op: T.impl.opName, impl: T.impl.name, machine: v.name, operator: S.operator, ha: st.coveredHa, pct: st.pct, overlapPct: st.overlapPct, gapM2: st.gapHa * 1e4,
      workMin: ses.workTime / 60, totalMin: (Date.now() - ses.start) / 60000, fuelL: v.fuelCap && ses.fuel0 != null ? Math.max(0, (ses.fuel0 - v.fuel) * v.fuelCap) : null, avgSpd: ses.speedN ? ses.speedSum / ses.speedN : 0,
      prod: hrs > 0.001 ? st.coveredHa / hrs : 0, eff: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null, passes: G.passes.length, dist: ses.dist / 1000 };
  },
  save() {
    const s = this.summary(); s.thumb = Coverage.snapshot(); const step = Math.max(1, Math.ceil(G.track.length / 700));
    s.track = G.track.filter((_, i) => i % step === 0).map(p => [+p.x.toFixed(1), +p.z.toFixed(1), +p.xte.toFixed(3), p.w, +p.v.toFixed(1)]); s.poly = T.field.poly;
    const list = Store.get('sessions', []); list.unshift(s); while (list.length > 12) list.pop(); if (!Store.set('sessions', list)) { list.pop(); Store.set('sessions', list); }
    Alerts.push('info', 'Operação salva no histórico.', 'saved' + Date.now(), { px: false }); Bus.emit('sessions');
  }
};
