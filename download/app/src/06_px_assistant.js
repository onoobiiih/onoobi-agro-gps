/* =====================================================================
   Rádio PX v2 — canais, individual/coletivo, identificação, voz quase em
   tempo real (blocos de 300 ms), efeito de rádio opcional, pedidos de apoio
   ===================================================================== */
const PX = {
  channels: ['Fazenda', 'Colheita', 'Plantio', 'Transporte'], ch: Store.get('pxch', 0), volume: 0.85, gain: 1.0, monitorAll: false, direct: null,
  history: [], operators: new Set(), tx: false, rec: null, stream: null, streams: new Map(), rxNow: null,
  add(item) { item.ts = item.ts || Date.now(); this.history.unshift(item); if (this.history.length > 120) this.history.pop(); if (item.from && item.from !== S.operator) this.operators.add(item.from); Bus.emit('px', item); },
  speak(text) {
    if (!S.pxVoice || !window.speechSynthesis) return;
    try {
      Snd.squelch(0.06, 0.1); const u = new SpeechSynthesisUtterance(text); u.lang = 'pt-BR'; u.rate = 1.05; u.pitch = 0.95; u.volume = this.volume;
      const vs = speechSynthesis.getVoices().filter(v => (v.lang || '').toLowerCase().startsWith('pt')); if (vs[0]) u.voice = vs[0];
      u.onend = () => Snd.squelch(0.05, 0.14); speechSynthesis.speak(u);
    } catch (e) {}
  },
  system(text, level, cat) { this.add({ from: 'Sistema', machine: null, ch: this.ch, text, level, sys: true, cat }); if (!Sync.mirror && (level !== 'info' || G.mode().voice !== 'quiet')) this.speak(text); },
  ident() { return { from: S.operator, machine: T.vehicle ? T.vehicle.name : null }; },
  sendText(text, kind) {
    const m = Object.assign(this.ident(), { ch: this.ch, to: this.direct, text, me: true, kind }); this.add(m); Snd.squelch(0.05, 0.08); Snd.tone(1750, 0.05, 'sine', 0.05, 0.08); vibrate(25);
    if (S.source === 'bridge') Link.api('/api/px', { ch: this.ch, to: this.direct, text, kind }).catch(e => toast('PX: ' + e.message, 'warn'));
    else this.simReply(text);
  },
  support(type) {
    const v = T.vehicle, where = v ? ` Posição ${Math.round(v.x)}, ${Math.round(v.z)} — ${T.fieldId}.` : '';
    const txt = { transbordo: 'Solicitando transbordo.', abastecimento: 'Solicitando abastecimento.', mecanico: 'Solicitando apoio mecânico.', insumos: 'Solicitando reposição de insumos.', geral: 'Solicitando apoio operacional.' }[type] || 'Solicitando apoio.';
    this.sendText(txt + where, 'support'); if (type === 'transbordo') Ops.requestTransfer();
  },
  simReply(text) {
    const who = T.others.filter(o => o.operator)[0]; if (!who) return;
    const r = /transbordo|carreta|descarga/i.test(text) ? 'Entendido, carreta a caminho.' : /abastec/i.test(text) ? 'Positivo, comboio saindo do pátio.' : /mec/i.test(text) ? 'Copiado, mecânico avisado.' : 'Copiado.';
    setTimeout(() => this.receive({ from: who.operator, machine: who.name, ch: this.ch, text: r }), 1500 + Math.random() * 1500);
  },
  receive(m) {
    if (m.from === S.operator && !m.chunk) return;
    if (m.to && m.to !== S.operator && m.from !== S.operator) return;
    if (!m.to && m.ch !== this.ch && !this.monitorAll) return;
    if (m.chunk) return this.onChunk(m);
    Snd.squelch(0.07, 0.12); this.add(Object.assign({}, m, { me: false }));
    if (m.audio) this.play(m.audio); else if (m.text) this.speak(`${m.from}${m.machine ? ', ' + m.machine.split(' (')[0] : ''}: ${m.text}`);
  },
  /* reprodução com efeito de rádio opcional (faixa 300–3400 Hz + leve saturação) */
  play(src, el) {
    const a = el || new Audio(src); a.volume = this.volume;
    if (S.radioFx) { try { const c = Snd.ensure(), s = c.createMediaElementSource(a), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), ws = c.createWaveShaper(); hp.type = 'highpass'; hp.frequency.value = 300; lp.type = 'lowpass'; lp.frequency.value = 3400; const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(2.2 * x); } ws.curve = curve; s.connect(hp); hp.connect(lp); lp.connect(ws); ws.connect(c.destination); } catch (e) {} }
    a.play().catch(() => {}); a.onended = () => Snd.squelch(0.05, 0.14); return a;
  },
  onChunk(m) {
    const c = m.chunk; if (m.from === S.operator) return;
    let st = this.streams.get(c.stream);
    if (!st) {
      st = { parts: [], from: m.from, machine: m.machine, mime: c.mime, ms: null }; this.streams.set(c.stream, st); this.rxNow = st; Bus.emit('ptt'); Snd.squelch(0.07, 0.1);
      if (window.MediaSource && MediaSource.isTypeSupported(c.mime)) {
        st.ms = new MediaSource(); st.audio = new Audio(URL.createObjectURL(st.ms)); st.queue = [];
        st.ms.addEventListener('sourceopen', () => { st.sb = st.ms.addSourceBuffer(c.mime); st.sb.addEventListener('updateend', () => { if (st.queue.length && !st.sb.updating) st.sb.appendBuffer(st.queue.shift()); else if (st.ended && !st.sb.updating) try { st.ms.endOfStream(); } catch (e) {} }); if (st.queue.length) st.sb.appendBuffer(st.queue.shift()); });
        this.play(null, st.audio);
      }
    }
    const bin = Uint8Array.from(atob(c.data), ch => ch.charCodeAt(0)); st.parts.push(bin);
    if (st.ms) { if (st.sb && !st.sb.updating && !st.queue.length) st.sb.appendBuffer(bin); else st.queue.push(bin); }
    if (c.final) {
      st.ended = true; if (st.sb && !st.sb.updating && !st.queue.length) try { st.ms.endOfStream(); } catch (e) {}
      const url = URL.createObjectURL(new Blob(st.parts, { type: c.mime })); if (!st.ms) this.play(url);
      this.add({ from: st.from, machine: st.machine, ch: m.ch, to: m.to, audio: url, me: false }); this.streams.delete(c.stream); this.rxNow = null; Bus.emit('ptt');
    }
  },
  async pttDown() {
    if (this.tx) return; this.tx = true; this.released = false; Bus.emit('ptt'); Snd.tone(1200, 0.05, 'square', 0.04); vibrate(30);
    try {
      if (!this.stream) this.stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } });
      const c = Snd.ensure(), src = c.createMediaStreamSource(this.stream), g = c.createGain(), dst = c.createMediaStreamDestination(); g.gain.value = this.gain; src.connect(g); g.connect(dst);
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
      const id = Math.random().toString(36).slice(2, 9), parts = []; let seq = 0;
      this.rec = new MediaRecorder(dst.stream, mime ? { mimeType: mime } : undefined);
      const post = (blob, final) => { if (S.source !== 'bridge') return; const fr = new FileReader(); fr.onload = () => Link.api('/api/px', { ch: this.ch, to: this.direct, chunk: { stream: id, seq: seq++, mime: this.rec.mimeType || mime, data: String(fr.result).split(',')[1] || '', final } }).catch(() => {}); fr.readAsDataURL(blob); };
      this.rec.ondataavailable = e => { if (e.data.size) { parts.push(e.data); post(e.data, false); } };
      this.rec.onstop = () => { post(new Blob([], { type: mime }), true); const blob = new Blob(parts, { type: this.rec.mimeType || mime }); if (blob.size > 1500) this.add(Object.assign(this.ident(), { ch: this.ch, to: this.direct, audio: URL.createObjectURL(blob), me: true })); };
      this.rec.start(300); if (this.released) this.rec.stop();
    } catch (e) { this.tx = false; Bus.emit('ptt'); toast('Microfone indisponível neste navegador/página — use as mensagens rápidas.', 'warn'); }
  },
  pttUp() { this.released = true; if (!this.tx) return; this.tx = false; Bus.emit('ptt'); if (this.rec && this.rec.state === 'recording') this.rec.stop(); Snd.squelch(0.06, 0.15); }
};

/* =====================================================================
   Assistente agrícola (texto e voz em pt-BR): executa comandos verificando
   compatibilidade, pede confirmação para o que interrompe a operação e
   nunca inventa dados que o jogo não informa.
   ===================================================================== */
const IMPL_WORDS = [['plantadeira', /planter|seeder|sowing/], ['semeadora', /seeder|sowing|planter/], ['pulverizador', /sprayer/], ['grade', /disc|harrow|cultiv/], ['arado', /plow/], ['subsolador', /subsoil/],
  ['distribuidor', /spread|fertil/], ['plataforma', /cutter|header/], ['carreta', /trailer/], ['enfardadora', /baler/], ['rocadeira', /mower/], ['implemento', /./]];
const Assistant = {
  log: [], pending: null,
  say(text, actions = [], speak) { this.log.push({ who: 'ai', text, actions }); Bus.emit('chat'); if (speak) PX.speak(text); },
  findImpl(s) {
    for (const [w, re] of IMPL_WORDS) if (s.includes(w)) { const im = T.impls.find(i => re.test(i.category || '')) || (w === 'implemento' ? T.impls.find(i => i.id === T.impl.id) : null); if (im) return im; if (w !== 'implemento') return { missing: w }; }
    return T.impls.find(i => i.id === T.impl.id) || null;
  },
  confirm(text, fn) { this.pending = fn; this.say(text, [['Confirmar', () => { const f = this.pending; this.pending = null; f && f(); }], ['Cancelar', () => { this.pending = null; this.say('Cancelado.'); }]], true); },
  run(target, action, value, label) { Remote.send(target, action, value, label).then(r => this.say(r.ok ? `${label}: confirmado pelo jogo.` : `${label}: ${r.msg || 'recusado'}.`, [], this.voice)); },
  ask(q, voice) {
    this.voice = !!voice; this.log.push({ who: 'me', text: q + (voice ? ' 🎙' : '') }); Bus.emit('chat');
    const s = norm(q), v = T.vehicle, im = T.impl, st = Coverage.stats(), rec = (im.speed || 10) * G.mode().speedF, R = (t, a) => setTimeout(() => this.say(t, a, voice), 250);
    if (this.pending && /^(sim|confirm|pode|ok)/.test(s)) { const f = this.pending; this.pending = null; return f(); }
    if (this.pending && /^(nao|cancel)/.test(s)) { this.pending = null; return R('Cancelado.'); }
    if (!v && !/ajuda|o que/.test(s)) return R('Nenhuma máquina conectada: não consigo executar nem consultar dados agora.');
    const num = (s.match(/(\d+(?:[.,]\d+)?)/) || [])[1]; const n = num != null ? parseFloat(num.replace(',', '.')) : null;
    // ---------- comandos de implemento ----------
    let m;
    if ((m = /\b(levantar|subir|abaixar|baixar|descer)\b/.exec(s)) && !/farol|luz/.test(s)) {
      const t = this.findImpl(s); if (!t) return R('Não há implemento acoplado.'); if (t.missing) return R(`Não encontrei ${t.missing} acoplada a esta máquina.`);
      if (!Remote.has(t, 'lower')) return R(`${t.name} não pode ser levantado/abaixado pelo jogo.`);
      const down = /abaixar|baixar|descer/.test(m[1]); return this.run(t.id, 'lower', down, `${down ? 'Abaixar' : 'Levantar'} ${t.name}`);
    }
    if (/\b(dobrar|desdobrar|recolher asas|abrir asas)\b/.test(s)) { const t = this.findImpl(s); if (!t || t.missing || !Remote.has(t, 'fold')) return R('O implemento atual não tem dobra controlável.'); const un = /desdobrar|abrir/.test(s); return this.run(t.id, 'fold', un, un ? 'Desdobrar' : 'Dobrar'); }
    if (/\b(tubo)\b/.test(s)) { const o = [v, ...T.impls].find(x => Remote.has(x, 'pipe')); if (!o) return R('Nenhum equipamento com tubo de descarga.'); const ext = /estend|abrir|abre/.test(s); return this.run(o === v ? 'vehicle' : o.id, 'pipe', ext, ext ? 'Estender tubo' : 'Recolher tubo'); }
    if (/descarga|descarregar/.test(s)) { const o = [v, ...T.impls].find(x => Remote.has(x, 'discharge')); if (!o) return R('Nenhum equipamento com descarga.'); const on = !/parar|interromper|desligar/.test(s); return this.run(o === v ? 'vehicle' : o.id, 'discharge', on, on ? 'Ativar descarga' : 'Interromper descarga'); }
    if (/\btampa/.test(s)) { const o = T.impls.find(x => Remote.has(x, 'cover')); if (!o) return R('Nenhum equipamento com tampas.'); const open = /abrir|abre/.test(s); return this.run(o.id, 'cover', open, open ? 'Abrir tampas' : 'Fechar tampas'); }
    // ---------- motor, luzes, sinalização ----------
    if (/motor/.test(s)) { if (!Remote.has(v, 'engine')) return R('Este veículo não permite controlar o motor.'); if (/deslig|parar/.test(s)) return this.confirm('Desligar o motor interrompe a operação. Confirma?', () => this.run('vehicle', 'engine', false, 'Desligar motor')); return this.run('vehicle', 'engine', true, 'Ligar motor'); }
    if (/farol|farois|luz|luzes/.test(s)) {
      if (!Remote.has(v, 'lights')) return R('Este veículo não permite controlar as luzes.');
      const bit = /traseir/.test(s) ? 1 : /dianteir|frente|trabalho/.test(s) ? 2 : /alto|alta/.test(s) ? 3 : 0, cap = ['light.road', 'light.workBack', 'light.workFront', 'light.highBeam'][bit];
      if (!Remote.has(v, cap)) return R('Esse tipo de farol não existe neste veículo.');
      const on = !/apagar|deslig/.test(s), mask = on ? (v.lights | (1 << bit)) : (v.lights & ~(1 << bit));
      return this.run('vehicle', 'lights', mask, `${on ? 'Acender' : 'Apagar'} ${['faróis de estrada', 'faróis traseiros de trabalho', 'faróis dianteiros de trabalho', 'farol alto'][bit]}`);
    }
    if (/giroflex|giro/.test(s)) { if (!Remote.has(v, 'beacon')) return R('Este veículo não tem giroflex.'); const on = !/deslig|apagar/.test(s); return this.run('vehicle', 'beacon', on, on ? 'Ligar giroflex' : 'Desligar giroflex'); }
    if (/pisca|alerta|seta/.test(s)) { if (!Remote.has(v, 'turnLights')) return R('Sem controle de setas neste veículo.'); const val = /deslig|apagar/.test(s) ? 0 : /alerta/.test(s) ? 3 : /esquerd/.test(s) ? 1 : /direit/.test(s) ? 2 : 3; return this.run('vehicle', 'turn', val, ['Desligar setas', 'Seta esquerda', 'Seta direita', 'Pisca-alerta'][val]); }
    if (/buzina/.test(s)) { if (!Remote.has(v, 'horn')) return R('Sem buzina controlável.'); Remote.send('vehicle', 'horn', true, 'Buzina'); return setTimeout(() => Remote.send('vehicle', 'horn', false, 'Buzina'), 600); }
    if (/tracao|4x4|diferencial|bloqueio/.test(s)) { const caps = /diferencial|bloqueio/.test(s) ? (/diant|frente/.test(s) ? ['diffFront'] : /tras/.test(s) ? ['diffRear'] : ['diffFront', 'diffRear']) : ['fourWD'], on = !/deslig|desativ|solt/.test(s);
      const ok = caps.filter(c => Remote.has(v, c)); if (!ok.length) return R(`${CAP_NAMES[caps[0]]} não está disponível neste veículo: o FS25 base não tem essa função (requer um mod de tração, como o VehicleControlAddon).`);
      return ok.forEach(c => this.run('vehicle', c, on, `${CAP_NAMES[c]} ${on ? 'ligado' : 'desligado'}`)); }
    if (/pneu|pressao/.test(s)) { if (!Remote.has(v, 'tirePressure')) return R('Pressão dos pneus não disponível neste veículo (requer mod de pneus).'); const m = /estrada|rodovia/.test(s) ? 'road' : /auto/.test(s) ? 'auto' : /campo/.test(s) ? 'field' : null; if (!m) return R(`Pneus em modo ${({ road: 'estrada', field: 'campo', auto: 'automático' })[v.tires && v.tires.mode] || '—'}${v.tires && v.tires.wheels[0].bar != null ? ', ' + fmt(v.tires.wheels[0].bar, 1) + ' bar' : ''}.`); return this.run('vehicle', 'tireMode', m, `Pneus: ${({ road: 'estrada', field: 'campo', auto: 'automático' })[m]}`); }
    if (/patinag|patina/.test(s)) return R(v.slip != null ? `Patinagem: ${fmt(v.slip * 100, 0)}%.${v.slip > 0.15 ? ' Alta — ligue o 4x4 ou reduza a pressão dos pneus no campo.' : ''}` : 'O jogo não informou a patinagem deste veículo.');
    // ---------- velocidade e ângulo ----------
    if (/velocidade/.test(s) && /(configur|defin|ajust|coloc|para)/.test(s) && n != null) {
      if (/manobra/.test(s)) { S.turnSpeed = n; saveSettings(); syncSettingsUI(); return R(`Velocidade de manobra: ${n} km/h.`); }
      if (/limite/.test(s)) { S.speedLimit = n; saveSettings(); syncSettingsUI(); return R(`Limite de velocidade: ${n} km/h.`); }
      if (/cruzeiro|controle/.test(s)) return this.run('vehicle', 'cruise', { speed: n, state: 1 }, `Controle de velocidade ${n} km/h`);
      S.workSpeed = n; saveSettings(); deriveWorkTool(); syncSettingsUI(); return R(`Velocidade de trabalho configurada para ${n} km/h${G.pilot ? ' — o piloto já está usando.' : '.'}`);
    }
    if (/angulo/.test(s) && /(configur|defin|ajust|para)/.test(s) && n != null) { const deg = Math.round(n) % 360, f = () => { G.abFromAngle(deg); this.say(`Linha A+ criada com ângulo de ${deg}°.`); }; return G.pilot ? this.confirm(`Trocar a linha para ${deg}° com o piloto ligado muda a trajetória. Confirma?`, f) : f(); }
    if (/melhor angulo|calcular.*angulo/.test(s)) { const p = Planner.analyze(); if (!p) return R('Preciso do contorno do talhão para calcular.'); const b = p.best.minTime; return R(`Melhor ângulo para menor tempo: ${b.deg}° — ${b.lines} passadas, ${b.turns} manobras, cerca de ${fmt(b.timeH * 60, 0)} min (estimativa do app).`, [[`Aplicar ${b.deg}°`, () => Planner.apply(b)]]); }
    // ---------- piloto, operação, automação ----------
    if (/piloto/.test(s)) { if (/inici|ativ|ligar|liga\b/.test(s)) { G.setPilot(true); return R(G.pilot ? 'Piloto automático iniciado.' : 'Não foi possível iniciar o piloto (veja o aviso na tela).'); } if (/deslig|parar|desativ/.test(s)) return this.confirm('Desligar o piloto automático agora?', () => { G.setPilot(false); this.say('Piloto desligado.'); }); }
    if (/pausar|pausa/.test(s)) return this.confirm('Pausar a operação (a máquina para)?', () => { if (!G.pilot) return this.say('O piloto não está ativo.'); if (!G.paused) G.togglePause(); this.say('Operação pausada.'); });
    if (/retomar|continuar/.test(s)) { if (G.paused) G.togglePause(); return R('Operação retomada.'); }
    if (/sequencia|cabeceira/.test(s) && /inici|execut|rodar/.test(s)) return this.confirm('Iniciar agora a sequência de cabeceira do perfil ativo?', () => { Auto.startSequence('manual'); this.say('Sequência de cabeceira iniciada.'); });
    if (/parar tudo|emergencia/.test(s)) return this.confirm('Acionar parada de emergência?', () => Auto.emergency());
    // ---------- perguntas ----------
    if (/quanto falta|terminar|restante do talhao|tempo restante/.test(s)) {
      const rate = G.session.workTime > 30 ? st.coveredHa / (G.session.workTime / 3600) : null;
      return R(`Faltam ${fmt(Math.max(0, st.fieldHa - st.coveredHa), 2)} ha de ${fmt(st.fieldHa, 2)} ha (${fmt(100 - st.pct, 1)}%).` + (rate ? ` No ritmo atual, cerca de ${fmt((st.fieldHa - st.coveredHa) / rate * 60, 0)} min.` : ' Ainda não há ritmo medido para estimar o tempo.'));
    }
    if (/semente|fertiliz|adubo|tanque|calda|graneleiro|reservatorio|insumo/.test(s)) {
      const want = /semente/.test(s) ? /SEED/ : /fertiliz|adubo/.test(s) ? /FERTIL/ : /graneleiro/.test(s) ? /WHEAT|BARLEY|CANOLA|MAIZE|SOY|GRAIN|OAT|SORGHUM|SUNFLOWER|RICE/ : /./;
      const units = [v, ...T.impls].flatMap(o => (o.fillUnits || []).map(f => Object.assign({ owner: o.name }, f))).filter(f => f.cap > 0 && !/DIESEL|DEF|AIR/.test(f.type) && want.test(f.type));
      if (!units.length) return R('O jogo não informou esse reservatório para o equipamento atual.');
      return R(units.map(f => `${f.owner}: ${f.title || f.type} ${fmt(f.level, 0)} de ${fmt(f.cap, 0)} L (${fmt(f.level / f.cap * 100, 0)}%)`).join('\n'));
    }
    if (/combustivel|diesel/.test(s)) return R(v.fuel != null ? `Combustível: ${fmt(v.fuel * 100, 0)}%${v.fuelCap ? ` (${fmt(v.fuel * v.fuelCap, 0)} de ${fmt(v.fuelCap, 0)} L)` : ''}.` : 'O jogo não informou o combustível deste veículo.');
    // ---------- recomendações (V1) ----------
    if (/velocid/.test(s)) return R(`Para ${(im.opName || 'esta operação').toLowerCase()} uso ${fmt(rec, 0)} km/h como referência (padrão do app${S.workSpeed ? ', definido por você' : ''}; não é dado do fabricante). Agora: ${fmt(v.speed, 1)} km/h.`);
    if (/largura|efetiv/.test(s)) { let sug = S.effWidthPct; if (st.overlapPct > 5) sug = Math.min(105, S.effWidthPct + 2); else if (Coverage.gapCells > 60) sug = S.effWidthPct - 2; return R(`Largura no jogo ${fmt(im.workWidth, 2)} m; passada ${fmt(G.spacing(), 2)} m. Sobreposição ${fmt(st.overlapPct, 1)}%, falhas ${fmt(st.gapHa * 1e4, 0)} m².` + (sug !== S.effWidthPct ? ` Sugiro largura efetiva ${sug}%.` : ' Ajuste está bom.'), sug !== S.effWidthPct ? [[`Aplicar ${sug}%`, () => { S.effWidthPct = sug; saveSettings(); G.recalc(); syncSettingsUI(); }]] : []); }
    if (/sobrepos/.test(s)) return R(`Sobreposição: ${fmt(st.overlapHa, 3)} ha (${fmt(st.overlapPct, 1)}%). Controle de seções ${S.sectionControl ? 'ativo' : 'DESLIGADO'}.`);
    if (/cabeceira|bordad|promont|reentr/.test(s)) { const need = Math.max(1, Math.ceil(((S.turnRadius || im.radius || 7) * 2) / Math.max(1, G.spacing()))); return R(`Raio de manobra ${S.turnRadius || im.radius || 7} m → recomendo ${need} passada(s) de cabeceira. Detectei ${G.reflex.length} reentrância(s) no contorno.`, need !== S.headlandPasses ? [[`Usar ${need}`, () => { S.headlandPasses = need; saveSettings(); G.recalc(); syncSettingsUI(); }]] : []); }
    if (/calibr|offset/.test(s)) { const p = G.passes.slice(0, 3); if (!p.length) return R('Faça ao menos uma passada completa com piloto para eu medir o desvio.'); const bias = p.reduce((a, x) => a + x.mean, 0) / p.length; return R(`Desvio médio: ${fmt(bias * 100, 1)} cm.`, Math.abs(bias) > 0.03 ? [[`Offset ${fmt((S.offset - bias) * 100, 0)} cm`, () => { S.offset = +(S.offset - bias).toFixed(2); saveSettings(); syncSettingsUI(); }]] : []); }
    if (/diagn|problema|erro/.test(s)) { const d = Diag.run(); return R(d.length ? d.map(x => `• ${x.title} (${x.source === 'telemetria' ? 'confirmado pela telemetria' : 'estimativa'}) — ${x.fix}`).join('\n') : 'Nenhum problema detectado.'); }
    if (/status|situa|resumo/.test(s)) return R(`${T.fieldId}: ${fmt(st.pct, 1)}% concluído (${fmt(st.coveredHa, 2)} de ${fmt(st.fieldHa, 2)} ha). ${im.opName} com ${im.name}. Piloto ${G.pilot ? 'ligado' : 'desligado'}.`);
    R('Posso: levantar/abaixar, ligar/desligar, dobrar, faróis, giroflex, setas, buzina, motor, velocidade de trabalho/manobra/limite, ângulo, piloto, pausar, sequência de cabeceira, quanto falta, reservatórios, combustível, melhor ângulo, diagnóstico.');
  }
};
