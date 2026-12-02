/* =====================================================================
   Smart Farming Automation — sequências e regras sem programação
   Cada passo é uma AÇÃO (enviada ao jogo e confirmada) ou uma ESPERA
   (condição lida da telemetria/GPS). Perfis por máquina, implemento,
   cultura e talhão. Interrupção imediata pelo app ou pelo volante no jogo.
   ===================================================================== */
const STEP_TYPES = {
  // esperas
  w_head: { kind: 'wait', name: 'Detectar aproximação do limite do talhão', param: ['dist', 'm', 20] },
  w_exit: { kind: 'wait', name: 'Esperar implemento sair da área útil' },
  w_turn: { kind: 'wait', name: 'Executar a manobra (aguarda o fim)' },
  w_align: { kind: 'wait', name: 'Alinhar com a próxima passada' },
  w_enter: { kind: 'wait', name: 'Esperar implemento entrar na área útil' },
  w_time: { kind: 'wait', name: 'Aguardar tempo', param: ['s', 's', 2] },
  // ações
  a_speed: { kind: 'act', name: 'Reduzir/definir velocidade', param: ['kmh', 'km/h', 6] },
  a_resume: { kind: 'act', name: 'Retomar a velocidade configurada' },
  a_off: { kind: 'act', name: 'Interromper a operação (desligar implemento)', cap: 'turnOn' },
  a_on: { kind: 'act', name: 'Reativar a operação (ligar implemento)', cap: 'turnOn' },
  a_raise: { kind: 'act', name: 'Levantar o implemento', cap: 'lower' },
  a_lower: { kind: 'act', name: 'Abaixar o implemento', cap: 'lower' },
  a_fold: { kind: 'act', name: 'Dobrar o implemento', cap: 'fold' },
  a_unfold: { kind: 'act', name: 'Desdobrar o implemento', cap: 'fold' },
  a_wlights: { kind: 'act', name: 'Ligar faróis de trabalho', vcap: 'light.workBack' },
  a_horn: { kind: 'act', name: 'Tocar buzina', vcap: 'horn' },
  a_say: { kind: 'act', name: 'Anunciar no rádio PX', param: ['text', 'texto', 'Manobra em andamento.'] },
  a_pause: { kind: 'act', name: 'Pausar o piloto' }
};
const RULE_TYPES = {
  tankEmpty: { name: 'Reservatório vazio/baixo', param: ['pct', '%', 5] }, grainFull: { name: 'Graneleiro cheio', param: ['pct', '%', 90] },
  fuelLow: { name: 'Combustível insuficiente', param: ['pct', '%', 12] }, obstacle: { name: 'Obstáculo detectado (marcações)' }, fieldDone: { name: 'Finalização do talhão' },
  xte: { name: 'Desvio excessivo de trajetória', param: ['cm', 'cm', 30] }, link: { name: 'Desconexão da telemetria' }, overlap: { name: 'Sobreposição excessiva', param: ['pct', '%', 8] },
  failure: { name: 'Falha operacional (implemento levantado/desligado trabalhando, comando recusado)' }
};
const RULE_ACTIONS = { announce: 'Anunciar no PX', pause: 'Pausar o piloto', stop: 'Parar a máquina (desliga piloto)', raise: 'Levantar implemento', off: 'Desligar implemento', transfer: 'Solicitar transbordo', emergency: 'Parada de emergência' };

const DEFAULT_PROFILE = () => ({
  id: 'padrao', name: 'Cabeceira padrão', scope: { machine: null, implement: null, crop: '', field: null }, enabled: true,
  sequence: { enabled: true, steps: [
    { t: 'w_head', p: 20 }, { t: 'a_speed', p: 6 }, { t: 'w_exit' }, { t: 'a_off' }, { t: 'a_raise' }, { t: 'w_turn' }, { t: 'w_align' }, { t: 'w_enter' }, { t: 'a_lower' }, { t: 'a_on' }, { t: 'a_resume' }
  ] },
  rules: [
    { t: 'tankEmpty', p: 5, a: ['announce', 'pause'], on: true }, { t: 'grainFull', p: 90, a: ['announce', 'transfer'], on: true }, { t: 'fuelLow', p: 12, a: ['announce'], on: true },
    { t: 'obstacle', a: ['announce'], on: true }, { t: 'fieldDone', a: ['announce', 'raise', 'off'], on: true }, { t: 'xte', p: 30, a: ['announce', 'pause'], on: true },
    { t: 'link', a: ['announce'], on: true }, { t: 'overlap', p: 8, a: ['announce'], on: true }, { t: 'failure', a: ['announce', 'pause'], on: true }
  ]
});

const Auto = {
  profiles: Store.get('autoProfiles', null) || [DEFAULT_PROFILE()], run: null, speedOverride: null, controlsImplement: false, ruleT: {}, xteT: 0, log: [],
  save() { Store.set('autoProfiles', this.profiles); Bus.emit('auto'); },
  /* perfil mais específico para o conjunto atual */
  active() {
    const mk = T.vehicle && Equip.keyOf(T.vehicle), ik = T.impl && T.impl.key, crop = norm(T.impl && T.impl.seedType), fid = T.field.id;
    let best = null, bs = -1;
    for (const p of this.profiles) {
      if (!p.enabled) continue; const sc = p.scope || {}; let s = 0;
      if (sc.machine) { if (sc.machine !== mk) continue; s += 4; } if (sc.implement) { if (sc.implement !== ik) continue; s += 4; }
      if (sc.crop) { if (norm(sc.crop) !== crop) continue; s += 2; } if (sc.field != null && sc.field !== '') { if (String(sc.field) !== String(fid)) continue; s += 1; }
      if (s > bs) { bs = s; best = p; }
    }
    return best;
  },
  note(t) { this.log.unshift({ t, at: Date.now() }); if (this.log.length > 60) this.log.pop(); Bus.emit('auto'); },
  startSequence(reason) {
    const p = this.active(); if (!p || !p.sequence.enabled) return toast('Nenhum perfil com sequência ativa', 'warn');
    this.run = { profile: p, i: 0, t0: now(), stepT: now(), reason, waiting: false }; this.controlsImplement = true;
    this.note(`Sequência “${p.name}” iniciada (${reason === 'manual' ? 'manual' : 'aproximação da cabeceira'})`); Bus.emit('auto');
  },
  abort(reason) {
    if (!this.run && this.speedOverride == null) return;
    this.run = null; this.speedOverride = null; this.controlsImplement = false; if (reason) this.note('Automação interrompida: ' + reason); Bus.emit('auto');
  },
  stopAll() { // interrupção imediata pelo app
    this.abort('pelo operador'); if (G.pilot) G.setPilot(false, true);
    if (T.vehicle && Remote.has(T.vehicle, 'cruise') && T.vehicle.cruise && T.vehicle.cruise.state) Remote.send('vehicle', 'cruise', { state: 0 }, 'Desligar controle de velocidade');
    Alerts.push('warn', 'Automação e piloto interrompidos pelo operador.', 'stopall', { cat: 'interrupcao', vars: {} });
  },
  emergency() { this.stopAll(); Remote.send('vehicle', 'emergency', true, 'Parada de emergência'); },
  release() { Remote.send('vehicle', 'emergency', false, 'Liberar parada de emergência'); },
  stepDone(st) {
    const im = T.impl, P = T.vehicle && [T.vehicle.x, T.vehicle.z];
    switch (st.t) {
      case 'w_head': return G.state === 'line' && G.distHead != null && G.distHead <= (st.p || 20);
      case 'w_exit': return !G.implInside || G.state === 'turn';
      case 'w_turn': return this.run.sawTurn && G.state === 'line';
      case 'w_align': return G.state === 'line' && (G.aligned || (Math.abs(G.xte) < 0.15 && Math.abs(G.headErr) < 8));
      case 'w_enter': return G.state === 'line' && G.implInside;
      case 'w_time': return now() - this.run.stepT >= (st.p || 2);
    }
    return true;
  },
  doAction(st) {
    const im = T.impl, v = T.vehicle;
    switch (st.t) {
      case 'a_speed': this.speedOverride = +st.p || 6; break;
      case 'a_resume': this.speedOverride = null; break;
      case 'a_off': setImplOn(false, true); break; case 'a_on': setImplOn(true, true); break;
      case 'a_raise': setImplLowered(false, true); break; case 'a_lower': setImplLowered(true, true); break;
      case 'a_fold': implCmd('fold', false, true); break; case 'a_unfold': implCmd('fold', true, true); break;
      case 'a_wlights': if (Remote.has(v, 'lights')) Remote.send('vehicle', 'lights', (v.lights | 0) | 2 | 4, 'Faróis de trabalho'); break;
      case 'a_horn': if (Remote.has(v, 'horn')) { Remote.send('vehicle', 'horn', true, 'Buzina'); setTimeout(() => Remote.send('vehicle', 'horn', false, 'Buzina'), 500); } break;
      case 'a_say': PX.system(st.p || 'Manobra.', 'info', 'automacao'); break;
      case 'a_pause': if (G.pilot && !G.paused) G.togglePause(); break;
    }
  },
  ruleAction(a, text) {
    if (a === 'announce') Alerts.push('warn', text, 'rule' + text, { cat: 'automacao', cooldown: 45 });
    else if (a === 'pause') { if (G.pilot && !G.paused) G.togglePause(); }
    else if (a === 'stop') { if (G.pilot) G.setPilot(false, true); }
    else if (a === 'raise') setImplLowered(false, true); else if (a === 'off') setImplOn(false, true);
    else if (a === 'transfer') Ops.requestTransfer(); else if (a === 'emergency') this.emergency();
  },
  fire(r, text) { const k = r.t; if (this.ruleT[k] && now() - this.ruleT[k] < 30) return; this.ruleT[k] = now(); this.note('Regra: ' + text); (r.a || []).forEach(a => this.ruleAction(a, text)); },
  tick(dt) {
    if (Sync.mirror) return;
    const p = this.active();
    // sequência de cabeceira: dispara sozinha na aproximação
    if (p && p.sequence.enabled && G.pilot && !G.paused && !this.run && G.state === 'line' && G.distHead != null) {
      const first = p.sequence.steps[0], d = first && first.t === 'w_head' ? (first.p || 20) : 20;
      if (G.distHead <= d && G.distHead > 0 && this.lastRunK !== G.k) { this.lastRunK = G.k; this.startSequence('auto'); }
    }
    if (this.run) {
      const r = this.run, steps = r.profile.sequence.steps;
      if (G.state === 'turn') r.sawTurn = true;
      if (!G.pilot && r.reason !== 'manual') { this.abort('piloto desligado'); }
      else {
        let guard = 0;
        while (this.run && r.i < steps.length && guard++ < 12) {
          const st = steps[r.i], def = STEP_TYPES[st.t];
          if (!def) { r.i++; continue; }
          if (def.kind === 'wait') { if (!this.stepDone(st)) break; }
          else { if ((def.cap && !Remote.has(T.impl, def.cap)) || (def.vcap && !Remote.has(T.vehicle, def.vcap))) this.note(`Passo ignorado (equipamento não suporta): ${def.name}`); else this.doAction(st); }
          r.i++; r.stepT = now(); Bus.emit('auto');
        }
        if (this.run && r.i >= steps.length) { this.note('Sequência concluída'); this.run = null; this.controlsImplement = false; this.speedOverride = null; Bus.emit('auto'); }
        if (this.run && now() - r.t0 > 180) this.abort('tempo limite da sequência (3 min)');
      }
    }
    // regras automáticas
    if (!p || !T.vehicle) return; const v = T.vehicle, im = T.impl, st = Coverage.stats();
    for (const r of p.rules) {
      if (!r.on) continue;
      if (r.t === 'tankEmpty') { const u = (im.fillUnits || []).find(f => f.cap > 0 && !/DIESEL|DEF|AIR/.test(f.type) && /plantio|semeadura|pulveriz|aduba|calc/.test(im.op)); if (u && u.level / u.cap * 100 <= r.p && im.lowered) this.fire(r, `${im.name}: ${u.title || u.type} em ${fmt(u.level / u.cap * 100, 0)}%.`); }
      if (r.t === 'grainFull') { const u = [v, ...T.impls].flatMap(o => o.fillUnits || []).find(f => f.cap > 0 && /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE|GRAIN/.test(f.type) && /harvester|combine/i.test(v.category || '')); if (u && u.level / u.cap * 100 >= r.p) this.fire(r, `Graneleiro em ${fmt(u.level / u.cap * 100, 0)}%: colheitadeira solicitando transbordo.`); }
      if (r.t === 'fuelLow' && v.fuel != null && v.fuel * 100 <= r.p) this.fire(r, `Combustível insuficiente: ${fmt(v.fuel * 100, 0)}%.`);
      if (r.t === 'fieldDone' && G.state === 'done' && !this.doneFired) { this.doneFired = true; this.fire(r, 'Talhão concluído com sucesso.'); }
      if (r.t === 'xte') { if (G.pilot && G.state === 'line' && G.aligned && !G.inDetour && Math.abs(G.xte) * 100 > r.p) { this.xteT += dt; if (this.xteT > 3) this.fire(r, `Desvio de ${fmt(Math.abs(G.xte) * 100, 0)} cm por mais de 3 s.`); } else this.xteT = 0; }
      if (r.t === 'overlap' && st.coveredHa > 0.2 && st.overlapPct > r.p) this.fire(r, `Sobreposição em ${fmt(st.overlapPct, 1)}%.`);
      if (r.t === 'failure') { if (!(G.pilot && G.state === 'line' && G.aligned && G.implInside && v.speed > 2 && !this.run)) this.failT = 0; }
      if (r.t === 'failure' && G.pilot && G.state === 'line' && G.aligned && G.implInside && v.speed > 2 && !this.run) {
        if (!im.lowered && Remote.has(im, 'lower')) { this.failT = (this.failT || 0) + dt; if (this.failT > 4) this.fire(r, 'Operação interrompida. Verifique o implemento (levantado durante o trabalho).'); }
        else if (im.lowered && !im.on && Remote.has(im, 'turnOn')) { this.failT = (this.failT || 0) + dt; if (this.failT > 4) this.fire(r, 'Operação interrompida. Verifique o implemento (desligado durante o trabalho).'); }
        else this.failT = 0;
      }
    }
    if (G.state !== 'done') this.doneFired = false;
  }
};
Bus.on('obstacle', m => { const p = Auto.active(), r = p && p.rules.find(x => x.t === 'obstacle' && x.on); if (r) Auto.fire(r, `Obstáculo detectado à frente: ${m.label}.`); });
Bus.on('conn', () => { if (!T.live && S.source === 'bridge') { const p = Auto.active(), r = p && p.rules.find(x => x.t === 'link' && x.on); if (r) Auto.fire(r, 'Telemetria desconectada: automações em estado seguro.'); } });
