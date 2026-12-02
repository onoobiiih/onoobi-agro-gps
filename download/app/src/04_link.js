/* =====================================================================
   Estado unificado (T), conexão com o jogo (Link) e comandos remotos (Remote)
   Simulador e ponte usam o MESMO protocolo v2: telemetria + acks.
   Um botão só aparece "ativo" quando a telemetria confirma o estado.
   ===================================================================== */
const T = {
  live: false, latency: 0, lastRx: 0, rxRate: 0, session: null, sim: true,
  vehicle: null, impls: [], impl: { id: null, name: '—', width: 0, workWidth: 0, caps: [], fillUnits: [], sectionsOn: [], speed: 10, radius: 7, hitch: 0, op: 'deslocamento', opName: 'Deslocamento' }, field: { poly: SimGame.FIELD.map(p => p.slice()), id: 7, source: 'sim' }, fieldId: 'Talhão 7',
  env: { minutes: 450, weather: '—', temp: null }, others: [], override: false, safeStop: false, emergency: false, pilotActive: false
};
const NO_IMPL = { id: null, name: 'Sem implemento de trabalho', width: 0, workWidth: 0, lowered: false, on: false, h: 0, caps: [], fillUnits: [], op: 'deslocamento', speed: 25, radius: 7, hitch: 0, sections: 0, position: null };

/* escolhe o implemento que trabalha o solo (ou a própria máquina, se colheitadeira) */
function deriveWorkTool() {
  const v = T.vehicle; if (!v) { T.impl = Object.assign({}, NO_IMPL); return; }
  let tool = T.impls.filter(i => (i.workWidth || i.width) > 0).sort((a, b) => (a.position === 'front') - (b.position === 'front'))[0];
  if (!tool && /harvester|combine/i.test(v.category || '')) tool = T.impls.find(i => /cutter|header/i.test(i.category || ''));
  const prev = T.impl || {};
  if (!tool) { T.impl = Object.assign({}, NO_IMPL, { sectionsOn: [] }); return; }
  const ci = catInfo(tool.category, tool.fillUnits), op = S.opMode !== 'auto' && OPS[S.opMode] ? S.opMode : ci.op;
  const hasTurnOn = (tool.caps || []).includes('turnOn');
  const pos = tool.position, hitch = tool.offset || (pos === 'front' ? -4.5 : pos === 'trailed' ? 5 : 3.5);
  T.impl = Object.assign({}, tool, {
    width: tool.width || 0, workWidth: tool.workWidth || tool.width || 0, lowered: !!tool.lowered, on: hasTurnOn ? !!tool.turnedOn : !!tool.lowered,
    h: tool.heading != null ? tool.heading : v.heading, op, opName: OPS[op].name, speed: OPS[op].speed, radius: S.turnRadius || ci.radius,
    hitch: pos === 'front' ? -Math.abs(hitch) : Math.abs(hitch), sections: tool.sections ? tool.sections.length : Math.max(1, Math.round((tool.workWidth || tool.width) / 2.25)),
    sectionsOn: prev.id === tool.id ? prev.sectionsOn || [] : [], cat: tool.category, key: tool.configFile
  });
  if (S.workSpeed > 0) T.impl.speed = S.workSpeed;
}

/* aplica um quadro de telemetria v2 (do simulador ou do jogo) */
function ingest(d) {
  const first = !T.live; T.live = true; T.lastRx = now(); T.session = d.session; T.sim = !!d.sim || !!(d.vehicle && d.vehicle.sim);
  if (d.sentAt) T.latency = Math.max(0, Date.now() - d.sentAt) + (d.fileAgeMs || 0);
  const prevKey = T.vehicle ? T.vehicle.configFile + '|' + T.impls.map(i => i.configFile).join(',') : '';
  if (d.vehicle) {
    const v = d.vehicle;
    T.vehicle = Object.assign({}, v, { h: v.heading, speed: Math.abs(v.speed || 0), caps: v.caps || [], fillUnits: v.fillUnits || [], lights: v.lights | 0, turn: v.turn | 0, cruise: v.cruise || { state: 0, speed: 0 } });
  } else T.vehicle = null;
  T.impls = (d.implements || []).map(i => Object.assign({}, i, { caps: i.caps || [], fillUnits: i.fillUnits || [] }));
  deriveWorkTool();
  const key = T.vehicle ? T.vehicle.configFile + '|' + T.impls.map(i => i.configFile).join(',') : '';
  if (key !== prevKey) Bus.emit('equipment', { first });
  if (d.field && d.field.polygon && d.field.polygon.length > 2) {
    const sig = d.field.id + ':' + d.field.polygon.length;
    if (sig !== Link.fieldSig) { Link.fieldSig = sig; T.fieldId = 'Talhão ' + d.field.id; T.field.id = d.field.id; G.setField(d.field.polygon, T.sim ? 'sim' : 'jogo'); }
  }
  if (d.env) Object.keys(d.env).forEach(k => { if (d.env[k] != null) T.env[k] = d.env[k]; });
  T.others = d.others || [];
  const wasOverride = T.override; T.override = !!d.override; T.safeStop = !!d.safeStop; T.emergency = !!d.emergency; T.pilotActive = !!(d.pilot && d.pilot.active);
  if (T.override && !wasOverride && G.pilot && !Sync.mirror) { G.setPilot(false, true); Auto.abort('Operador assumiu o volante'); Alerts.push('warn', 'Volante assumido pelo operador: piloto e automações desligados.', 'override', { cat: 'interrupcao', vars: {} }); }
  for (const a of d.acks || []) Remote.onAck(a);
  if (first) Alerts.push('info', T.sim ? 'Simulador pronto.' : 'Sinal de telemetria estável.', 'stable', { cat: 'conexao', px: !T.sim });
}

const Link = {
  sim: null, es: null, token: Store.get('token', null), connected: false, fieldSig: null, sendT: 0, rx: 0, rxT: 0, lastDrive: null, retry: 0, hello: null,
  base() { return (S.bridgeUrl || '').replace(/\/$/, ''); },
  start() {
    this.stop();
    if (S.source === 'sim') {
      this.connected = true; T.live = false; this.fieldSig = null; Sync.startSim(); Bus.emit('conn');
    } else this.connect();
  },
  stop() { if (this.es) this.es.close(); this.es = null; this.sim = null; this.connected = false; T.live = false; Bus.emit('conn'); },
  /* ---------- ponte ---------- */
  connect() {
    if (!this.token) { Bus.emit('needPair'); return; }
    if (location.protocol === 'https:' && /^http:/.test(this.base())) toast('O navegador bloqueia http dentro de https. Abra o app pelo endereço da ponte (http://IP-DO-PC:8770).', 'warn', 7000);
    try { this.es = new EventSource(this.base() + '/api/stream?token=' + encodeURIComponent(this.token)); } catch (e) { toast('Endereço da ponte inválido', 'crit'); return; }
    this.es.addEventListener('hello', ev => { this.hello = JSON.parse(ev.data); this.connected = true; Sync.onHello(); this.retry = 0; T.role = this.hello.role; Bus.emit('conn'); Alerts.push('info', 'Conectado à ponte.', 'hello', { cat: 'conexao', px: false }); });
    this.es.addEventListener('telemetry', ev => { this.rx++; ingest(JSON.parse(ev.data)); });
    this.es.addEventListener('ack', ev => Remote.onAck(JSON.parse(ev.data)));
    this.es.addEventListener('px', ev => PX.receive(JSON.parse(ev.data)));
    this.es.addEventListener('central', ev => Ops.onCentral(JSON.parse(ev.data)));
    this.es.addEventListener('library', () => Equip.refresh());
    this.es.addEventListener('role', ev => Sync.onRole(JSON.parse(ev.data)));
    this.es.addEventListener('sync', ev => Sync.onBridge(JSON.parse(ev.data)));
    this.es.addEventListener('safe', () => Alerts.push('warn', 'A ponte colocou o piloto em estado seguro.', 'safeb', { cat: 'conexao' }));
    this.es.onerror = () => {
      const was = this.connected; this.connected = false; T.live = false; Bus.emit('conn');
      if (was) { Alerts.push('warn', 'Telemetria perdida — reconectando…', 'lost', { cat: 'conexao', cooldown: 20 }); safeState('Conexão perdida'); }
      this.es.close(); this.es = null; this.retry++;
      this.api('/api/status').then(() => setTimeout(() => S.source === 'bridge' && !this.es && this.connect(), Math.min(10000, 500 * this.retry)))
        .catch(e => { if (e.status === 401) { this.token = null; Store.set('token', null); Bus.emit('needPair'); } else setTimeout(() => S.source === 'bridge' && !this.es && this.connect(), Math.min(10000, 800 * this.retry)); });
    };
  },
  async pair(pin) {
    const r = await fetch(this.base() + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, device: navigator.userAgent.split(') ')[0].split('(')[1] || 'Aparelho', operator: S.operator }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Falha no pareamento');
    this.token = j.token; Store.set('token', j.token); this.connect(); return j;
  },
  async api(p, body) {
    const r = await fetch(this.base() + p, { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, this.token ? { Authorization: 'Bearer ' + this.token } : {}, this.hello ? { 'X-Session': this.hello.session } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j;
  },
  imgUrl(file) { return this.base() + '/lib/img/' + file + '?token=' + encodeURIComponent(this.token || ''); },
  /* ---------- envio de piloto ---------- */
  drive(d) {
    if (S.source === 'sim') { if (this.sim) this.sim.drive(d); return; }
    if (!this.connected) return;
    this.api('/api/drive', d).catch(() => {});
  },
  tick(dt) {
    if (S.source === 'sim' && this.sim) {
      const steer = Sim.steerInput || 0; this.sim.setManual(steer, Sim.manualSpeed);
      const n = 4; for (let i = 0; i < n; i++) this.sim.step(dt / n);
      const tel = this.sim.telemetry(); ingest(tel); Sync.pubTel(tel);
    } else if (S.source === 'sim' && Sync.mirror) Sync.pubManual();
    this.rxT += dt; if (this.rxT > 1) { T.rxRate = this.rx / this.rxT; this.rx = 0; this.rxT = 0; }
    // piloto → jogo
    this.sendT += dt; const period = S.source === 'sim' ? 0 : 1 / S.telemetryHz;
    if (this.sendT >= period) {
      this.sendT = 0;
      const steering = G.pilot && !G.paused && G.carrot && G.mode().steer;
      let speed = G.speedCmd != null ? G.speedCmd : -1; if (Auto.speedOverride != null && G.pilot) speed = Auto.speedOverride;
      if (S.speedLimit > 0 && speed > S.speedLimit) speed = S.speedLimit;
      const d = { pilot: steering ? 1 : 0, tx: steering ? G.carrot[0] : 0, tz: steering ? G.carrot[1] : 0, speed, engage: G.engage, xte: +(G.xte || 0).toFixed(3), line: G.lineK,
        head: G.distHead != null ? Math.round(G.distHead) : -1, rec: Math.round(T.impl.speed || 0), prec: Math.round(G.precision), pct: +Coverage.stats().pct.toFixed(1), state: G.state,
        alert: (Alerts.list[0] && Date.now() - Alerts.list[0].ts < 5000) ? Alerts.list[0].text : '', status: G.pilot ? 'Piloto' : (T.vehicle && T.vehicle.speed > 1 ? 'Em movimento' : 'Parado'), op: T.impl.opName, area: +Coverage.stats().coveredHa.toFixed(2) };
      if (!Sync.mirror && (d.pilot || (this.lastDrive && this.lastDrive.pilot) || S.source === 'sim' || Math.random() < 0.1)) this.drive(d);
      this.lastDrive = d;
    }
    // telemetria parada → estado seguro do lado do app
    if (T.live && now() - T.lastRx > (Sync.mirror && S.source === 'sim' ? 3 : 2)) { T.live = false; Bus.emit('conn'); safeState('Telemetria parada'); }
  }
};
/* estado seguro: piloto e automações desligados; o mod faz o mesmo dentro do jogo */
function safeState(reason) {
  if (Sync.mirror) return;
  if (G.pilot) G.setPilot(false, true);
  Auto.abort(reason); Remote.failPending(reason);
}

/* entrada manual do simulador (direção e velocidade do "operador") */
const Sim = { steerInput: 0, manualSpeed: 0 };

/* ---------- comandos remotos com confirmação ---------- */
const Remote = {
  seq: 1, pending: new Map(), recent: [],
  /* devolve Promise<{ok,msg}>; o estado visual só muda pela telemetria */
  send(target, action, value, label) {
    return new Promise(resolve => {
      const done = (a) => { resolve(a); Bus.emit('remote'); };
      if (!T.live && S.source === 'bridge') { toast('Sem conexão com o jogo', 'warn'); return done({ ok: false, msg: 'Sem conexão' }); }
      const key = target + ':' + action, item = { target, action, value, label: label || action, t0: Date.now(), done, key };
      if (S.source === 'sim') {
        const id = Sync.base + this.seq++; item.id = id; this.pending.set(id, item); Sync.simCmd({ id, target, action, value }); Bus.emit('remote');
      } else {
        Link.api('/api/cmd', { target, action, value }).then(r => { item.id = r.id; this.pending.set(r.id, item); Bus.emit('remote'); }).catch(e => done({ ok: false, msg: e.message }));
      }
      setTimeout(() => { if (item.id != null && this.pending.has(item.id)) this.onAck({ id: item.id, ok: false, msg: 'Sem confirmação do jogo' }); }, 5000);
    });
  },
  onAck(a) {
    const p = this.pending.get(a.id); if (!p) return; this.pending.delete(a.id);
    const rec = { label: p.label, ok: a.ok, msg: a.msg, at: Date.now(), action: p.action, target: p.target };
    this.recent.unshift(rec); if (this.recent.length > 40) this.recent.pop();
    if (!a.ok) { toast(`${p.label}: ${a.msg || 'recusado pelo jogo'}`, 'warn', 5000); Snd.warn(); }
    p.done({ ok: a.ok, msg: a.msg });
  },
  isPending(target, action) { for (const p of this.pending.values()) if (p.target === target && p.action === action) return true; return false; },
  failPending(reason) { for (const [id] of this.pending) this.onAck({ id, ok: false, msg: reason }); },
  has(o, cap) { return !!o && (o.caps || []).includes(cap); }
};

/* ações de implemento usadas pelo GPS e pela automação */
let lastImplCmd = {};
function implCmd(action, v, auto) {
  const im = T.impl; if (!im || im.id == null) return Promise.resolve({ ok: false });
  const cap = action === 'lower' ? 'lower' : action === 'turnOn' ? 'turnOn' : action;
  if (!Remote.has(im, cap)) return Promise.resolve({ ok: false, msg: 'Não suportado' });
  const k = im.id + action;
  if (Remote.isPending(im.id, action)) return Promise.resolve({ ok: true });
  if (auto && lastImplCmd[k] && lastImplCmd[k].v === !!v && now() - lastImplCmd[k].t < 1.5) return Promise.resolve({ ok: true });
  lastImplCmd[k] = { v: !!v, t: now() }; if (!auto) Snd.click();
  const labels = { lower: v ? 'Abaixar implemento' : 'Levantar implemento', turnOn: v ? 'Ligar implemento' : 'Desligar implemento', fold: v ? 'Desdobrar' : 'Dobrar' };
  return Remote.send(im.id, action, !!v, labels[action] || action);
}
const setImplLowered = (v, auto) => implCmd('lower', v, auto);
const setImplOn = (v, auto) => implCmd('turnOn', v, auto);
