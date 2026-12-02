/* =====================================================================
   SimGame — emulador do Farming Simulator 25 com o MESMO protocolo v2
   do mod Lua. Usado pelo app (modo simulador) e pela ponte (--fake).
   Recebe comandos, executa no "jogo" simulado e confirma com ack.
   Todos os equipamentos aqui são fictícios e marcados "(simulador)":
   não representam modelos reais e não têm especificações de fabricante.
   ===================================================================== */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const wrapPi = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const dir = h => [Math.sin(h), Math.cos(h)], left = h => [Math.cos(h), -Math.sin(h)];

  const FIELD = [[0, 0], [260, -10], [300, 40], [310, 150], [230, 210], [150, 200], [140, 150], [100, 150], [95, 205], [20, 210], [-10, 120]];
  const VCAPS = ['engine', 'lights', 'light.road', 'light.workFront', 'light.workBack', 'light.highBeam', 'beacon', 'turnLights', 'horn', 'cruise', 'pilot', 'fourWD', 'diffFront', 'diffRear', 'tirePressure'];
  const TIRE_BAR = { road: 2.2, field: 1.0 };
  const VEHICLES = {
    tractor: { name: 'ST-310 (simulador)', brand: 'ONOOBI Sim', model: 'ST-310', category: 'tractorsL', power: 310, maxSpeed: 50, fuelCap: 600, wheelbase: 2.9,
      configs: { Motor: 'Padrão', Pneus: 'Duplo traseiro', Lastro: 'Contrapeso dianteiro' }, caps: VCAPS.slice(), fill: [] },
    combine: { name: 'SC-9 (simulador)', brand: 'ONOOBI Sim', model: 'SC-9', category: 'harvesters', power: 540, maxSpeed: 30, fuelCap: 1000, wheelbase: 3.8,
      configs: { Motor: 'Padrão', Graneleiro: '12.500 L' }, caps: VCAPS.concat(['turnOn', 'pipe', 'discharge']), fill: [{ type: 'WHEAT', title: 'Trigo', cap: 12500, level: 0 }] }
  };
  const IMPLS = {
    weight: { name: 'Contrapeso 1.500 kg (simulador)', category: 'weights', pos: 'front', width: 0, caps: [], offset: 3.4 },
    planter: { name: 'Plantadeira PL-12 (simulador)', category: 'planters', pos: 'rear', width: 9, offset: 4.2, caps: ['lower', 'turnOn', 'fold'], foldable: true, seed: 'SOYBEAN', seedTitle: 'Soja',
      fill: [{ type: 'SEEDS', title: 'Sementes', cap: 3000, level: 2600, use: 150 }, { type: 'FERTILIZER', title: 'Fertilizante', cap: 2400, level: 2000, use: 220 }] },
    sprayer: { name: 'Pulverizador PV-24 (simulador)', category: 'sprayers', pos: 'trailed', width: 24, offset: 5.5, caps: ['lower', 'turnOn', 'fold', 'sections'], foldable: true, sections: 8,
      fill: [{ type: 'HERBICIDE', title: 'Herbicida', cap: 4000, level: 3600, use: 150 }] },
    cultivator: { name: 'Grade GR-7 (simulador)', category: 'discHarrows', pos: 'rear', width: 7, offset: 3.8, caps: ['lower', 'fold'], foldable: true },
    spreader: { name: 'Distribuidor DS-18 (simulador)', category: 'fertilizerSpreaders', pos: 'rear', width: 18, offset: 2.0, caps: ['lower', 'turnOn', 'cover'],
      fill: [{ type: 'FERTILIZER', title: 'Fertilizante', cap: 2000, level: 1800, use: 300 }] },
    trailer: { name: 'Carreta graneleira CG-20 (simulador)', category: 'trailers', pos: 'trailed', width: 0, offset: 5.0, caps: ['cover', 'discharge'],
      fill: [{ type: 'WHEAT', title: 'Trigo', cap: 20000, level: 0 }] },
    cutter: { name: 'Plataforma PT-12 (simulador)', category: 'cutters', pos: 'front', width: 12, offset: 4.5, caps: ['lower', 'turnOn'] }
  };
  const SETUPS = {
    plantio: ['tractor', ['weight', 'planter']], pulverizacao: ['tractor', ['weight', 'sprayer']], preparo: ['tractor', ['cultivator']],
    adubacao: ['tractor', ['spreader']], transporte: ['tractor', ['trailer']], colheita: ['combine', ['cutter']]
  };

  function SimGame(opts) {
    opts = opts || {};
    this.t = 0; this.seq = 0; this.acks = []; this.session = 'sim-' + Math.random().toString(36).slice(2, 8);
    this.drv = { pilot: 0, tx: 0, tz: 0, speed: -1, engage: 0, at: -1 };
    this.override = false; this.overrideEngage = -1; this.safeStop = false;
    this.manual = { steer: 0, speed: 0 }; this.env = { minutes: 7 * 60 + 30, weather: 'Ensolarado', temp: 19, day: 31, month: 9, moneyText: '7.101 €' };
    this.load(opts.setup || 'plantio');
    this.fleet = [
      { id: 21, name: 'ST-310 (simulador)', operator: 'Operador 2 (sim)', implement: 'Grade GR-7 (simulador)', op: 'Gradagem', x: 420, z: 60, h: 0, speed: 11, fieldId: 8, fuel: 0.64, fill: null, status: 'Trabalhando', area: 1.2, progress: 31 },
      { id: 22, name: 'SC-9 (simulador)', operator: 'Operador 3 (sim)', implement: 'Plataforma PT-12 (simulador)', op: 'Colheita', x: 150, z: 330, h: Math.PI / 2, speed: 6, fieldId: 9, fuel: 0.41, fill: 0.62, status: 'Colhendo', area: 3.4, progress: 54 },
      { id: 23, name: 'ST-310 (simulador)', operator: 'Operador 4 (sim)', implement: 'Carreta graneleira CG-20 (simulador)', op: 'Transbordo', x: -60, z: 40, h: 0, speed: 0, fieldId: null, fuel: 0.12, fill: 0.0, status: 'Aguardando', area: 0, progress: 0 }
    ];
  }
  SimGame.SETUPS = SETUPS; SimGame.FIELD = FIELD;
  SimGame.prototype.load = function (setup) {
    const s = SETUPS[setup] || SETUPS.plantio, vp = VEHICLES[s[0]];
    const old = this.v;
    this.setup = setup;
    this.v = Object.assign(JSON.parse(JSON.stringify(vp)), {
      id: s[0] === 'combine' ? 2 : 1, key: s[0], x: old ? old.x : 25, z: old ? old.z : 25, y: 0, h: old ? old.h : Math.PI / 2, speed: 0, steer: 0, wheelRot: 0,
      rpm: 850, fuel: old ? old.fuel : 0.82, fuelUsage: 0, engineOn: true, starting: 0, lights: 0, beacon: false, turn: 0, horn: false,
      cruise: { state: 0, speed: 10 }, fourWD: true, diffFront: false, diffRear: false, tireMode: 'field', tireBar: [1.0, 1.0, 1.0, 1.0], slip: 0, load: 0, hours: 1234.5, damage: 0.04, wear: 0.12, pitch: 0, roll: 0
    });
    this.impls = s[1].map((k, i) => Object.assign(JSON.parse(JSON.stringify(IMPLS[k])), {
      id: 100 + i, key: k, lowered: false, lift: 1, on: false, unfolded: !IMPLS[k].foldable, foldP: IMPLS[k].foldable ? 0 : 1,
      cover: false, pipe: false, pipeP: 0, discharge: false, h: this.v.h, damage: 0.02 + i * 0.03, wear: 0.08, hours: 410.2 + i * 37,
      sectionsOn: IMPLS[k].sections ? Array(IMPLS[k].sections).fill(true) : null
    }));
    this.v.pipe = false; this.v.pipeP = 0; this.v.discharge = false; this.v.on = false;
  };
  SimGame.prototype.ack = function (id, ok, msg) { this.acks.push({ id, ok: !!ok, msg: msg || '', at: Date.now() }); if (this.acks.length > 30) this.acks.shift(); };
  SimGame.prototype.findTarget = function (target) { if (target == null || target === 'vehicle' || target === this.v.id) return this.v; return this.impls.find(i => i.id === target || String(i.id) === String(target)); };
  SimGame.prototype.has = function (o, cap) { return (o.caps || []).indexOf(cap) >= 0; };

  /* ---------------- comandos de controle (com confirmação) ---------------- */
  SimGame.prototype.command = function (c) {
    const id = c.id, a = c.action, val = c.value, self = this;
    if (c.type === 'sim') { if (a === 'setup' && SETUPS[val]) { this.load(val); return this.ack(id, true, 'Equipamento trocado no simulador'); } return this.ack(id, false, 'Comando de simulador desconhecido'); }
    const o = this.findTarget(c.target); if (!o) return this.ack(id, false, 'Equipamento não encontrado');
    const v = this.v, need = cap => { if (!self.has(o, cap)) { self.ack(id, false, 'Não suportado por este equipamento'); return false; } return true; };
    const later = (fn, ms) => setTimeout(fn, ms || 120 + Math.random() * 200);
    switch (a) {
      case 'engine': if (!need('engine')) return; if (val) { if (v.engineOn) return this.ack(id, true, 'Motor já ligado'); v.starting = 1.2; later(() => this.ack(id, true, 'Partida dada'), 60); } else { v.engineOn = false; v.cruise.state = 0; later(() => this.ack(id, true, 'Motor desligado')); } return;
      case 'lights': if (!need('lights')) return; v.lights = val | 0; later(() => this.ack(id, true)); return;
      case 'beacon': if (!need('beacon')) return; v.beacon = !!val; later(() => this.ack(id, true)); return;
      case 'turn': if (!need('turnLights')) return; v.turn = val | 0; later(() => this.ack(id, true)); return;
      case 'horn': if (!need('horn')) return; v.horn = !!val; later(() => this.ack(id, true), 30); return;
      case 'cruise': if (!need('cruise')) return; if (val && typeof val === 'object') { if (val.speed != null) v.cruise.speed = clamp(+val.speed, 1, v.maxSpeed); if (val.state != null) v.cruise.state = val.state ? 1 : 0; } later(() => this.ack(id, true)); return;
      case 'lower': if (!need('lower')) return; if (o.foldable && !o.unfolded && val) return this.ack(id, false, 'Desdobre o implemento antes de abaixar');
        o.lowered = !!val; later(() => this.ack(id, true)); return;
      case 'turnOn': if (!need('turnOn')) return; if (val && !v.engineOn) return this.ack(id, false, 'Ligue o motor primeiro'); if (val && o.foldable && !o.unfolded) return this.ack(id, false, 'Desdobre o implemento antes de ligar');
        o.on = !!val; later(() => this.ack(id, true)); return;
      case 'fold': if (!need('fold')) return; if (o.lowered || o.on) return this.ack(id, false, 'Levante e desligue antes de dobrar/desdobrar'); o.unfolded = !!val; later(() => this.ack(id, true)); return;
      case 'cover': if (!need('cover')) return; o.cover = !!val; later(() => this.ack(id, true)); return;
      case 'pipe': if (!need('pipe')) return; o.pipe = !!val; if (!val) o.discharge = false; later(() => this.ack(id, true)); return;
      case 'discharge': if (!need('discharge')) return; if (val && o.pipe === false && this.has(o, 'pipe')) return this.ack(id, false, 'Estenda o tubo antes de descarregar'); o.discharge = !!val; later(() => this.ack(id, true)); return;
      case 'sections': if (!need('sections')) return; if (Array.isArray(val) && o.sectionsOn) { o.sectionsOn = o.sectionsOn.map((_, i) => !!val[i]); later(() => this.ack(id, true)); } else this.ack(id, false, 'Valor inválido'); return;
      case 'fourWD': case 'diffFront': case 'diffRear': if (!need(a)) return; v[a] = !!val; later(() => this.ack(id, true)); return;
      case 'tireMode': if (!need('tirePressure')) return; if (!['road', 'field', 'auto'].includes(val)) return this.ack(id, false, 'Modo inválido'); v.tireMode = val; later(() => this.ack(id, true, 'Ajustando pressão…')); return;
      case 'emergency': this.emergency = !!val; if (val) { v.cruise.state = 0; this.drv.pilot = 0; this.manual.speed = 0; } later(() => this.ack(id, true, val ? 'Parada de emergência' : 'Liberado'), 30); return;
      default: return this.ack(id, false, 'Comando não reconhecido pelo equipamento');
    }
  };
  /* piloto: ponto alvo + velocidade, igual ao mod */
  SimGame.prototype.drive = function (d) {
    if (d.engage !== this.drv.engage) { this.override = false; if (d.pilot) this.emergency = false; }
    this.drv = Object.assign({}, d, { at: this.t }); this.safeStop = false;
  };
  SimGame.prototype.setManual = function (steer, speed) { this.manual.steer = steer; if (speed != null) this.manual.speed = speed; };

  /* ---------------- física ---------------- */
  SimGame.prototype.step = function (dt) {
    this.t += dt; const v = this.v;
    const pilotFresh = this.drv.pilot && (this.t - this.drv.at) < 1.5;
    if (this.drv.pilot && !pilotFresh && !this.safeStop) { this.safeStop = true; v.cruise.state = 0; } // estado seguro: perda de comando
    if (pilotFresh && Math.abs(this.manual.steer) > 0.3 && !this.override) { this.override = true; this.overrideEngage = this.drv.engage; }
    const piloting = pilotFresh && !this.override;
    if (v.starting > 0) { v.starting -= dt; if (v.starting <= 0) v.engineOn = true; }
    // velocidade alvo
    let target;
    if (piloting && this.drv.speed >= 0) target = this.drv.speed;
    else if (v.cruise.state) target = v.cruise.speed;
    else if (this.safeStop) target = 0;
    else target = this.manual.speed;
    if (!v.engineOn || this.emergency) target = 0;
    target = Math.min(target, v.maxSpeed);
    v.speed += clamp(target - v.speed, -7 * dt, 4.5 * dt);
    // direção
    let want = this.manual.steer * 0.62;
    if (piloting) {
      const dx = this.drv.tx - v.x, dz = this.drv.tz - v.z, l = dx * Math.cos(v.h) - dz * Math.sin(v.h), D = Math.max(2.25, dx * dx + dz * dz);
      want = Math.atan(2 * l / D * v.wheelbase);
    }
    want = clamp(want, -0.62, 0.62); v.steer += clamp(want - v.steer, -1.1 * dt, 1.1 * dt);
    const ms = v.speed / 3.6, d = dir(v.h);
    v.h = wrapPi(v.h + ms / v.wheelbase * Math.tan(v.steer) * dt); v.x += d[0] * ms * dt; v.z += d[1] * ms * dt; v.wheelRot = (v.wheelRot + ms / 0.9 * dt) % TAU;
    const ter = (x, z) => 1.6 * Math.sin(x / 55) + 1.1 * Math.cos(z / 40), l = left(v.h);
    v.y = ter(v.x, v.z); v.pitch = Math.atan(ter(v.x + d[0], v.z + d[1]) - v.y) * 57.3; v.roll = Math.atan(ter(v.x + l[0], v.z + l[1]) - v.y) * 57.3;
    // implementos
    let load = 0.12;
    for (const im of this.impls) {
      im.lift = lerp(im.lift, im.lowered ? 0 : 1, Math.min(1, dt * 2.2)); im.foldP = lerp(im.foldP, im.unfolded ? 1 : 0, Math.min(1, dt * 0.9));
      if (im.pos === 'trailed') im.h = wrapPi(im.h + ms / Math.max(1.5, im.offset) * Math.sin(wrapPi(v.h - im.h)) * dt); else im.h = v.h;
      const p = this.implPos(im); im.x = p[0]; im.z = p[1];
      const working = im.width > 0 && im.lowered && im.lift < 0.3 && (im.on || !this.has(im, 'turnOn')) && im.foldP > 0.95 && v.speed > 0.5;
      im.working = working;
      if (working) {
        load += 0.45; const ha = im.width * ms * dt / 1e4;
        (im.fill || []).forEach(f => { if (f.use) f.level = Math.max(0, f.level - f.use * ha); });
        if (im.key === 'cutter' && v.on) (v.fill || []).forEach(f => { f.level = Math.min(f.cap, f.level + 11000 * ha); });
      }
    }
    if (v.pipe !== undefined) v.pipeP = lerp(v.pipeP, v.pipe ? 1 : 0, Math.min(1, dt * 0.8));
    if (v.discharge && v.pipeP > 0.9) (v.fill || []).forEach(f => { f.level = Math.max(0, f.level - 150 * dt); if (f.level <= 0) v.discharge = false; });
    for (const im of this.impls) if (im.discharge) (im.fill || []).forEach(f => { f.level = Math.max(0, f.level - 250 * dt); if (f.level <= 0) im.discharge = false; });
    load += v.speed / 40;
    // pneus: a pressão muda devagar (compressor); auto = campo dentro do talhão, estrada fora
    const inField = (function (p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; })([v.x, v.z], FIELD);
    const tbar = TIRE_BAR[v.tireMode === 'auto' ? (inField ? 'field' : 'road') : v.tireMode] || 1.6;
    v.tireBar = v.tireBar.map(b => b + clamp(tbar - b, -0.04 * dt, 0.04 * dt));
    // patinagem: cresce com a carga de tração; 4x4, bloqueios e pressão baixa no campo reduzem
    const draft = this.impls.some(i => i.working) ? 0.11 : 0.02;
    let slip = v.speed > 0.5 ? draft * (inField ? 1 : 0.3) : 0;
    if (v.fourWD) slip *= 0.55; if (v.diffFront) slip *= 0.85; if (v.diffRear) slip *= 0.8; if (inField) slip *= clamp(0.55 + (v.tireBar[0] - 0.8) * 0.35, 0.55, 1.1);
    v.slip = lerp(v.slip, slip + (slip > 0 ? (Math.random() - 0.5) * 0.01 : 0), Math.min(1, dt * 2)); v.load = clamp(load / 1.4, 0, 1);
    v.rpm = v.engineOn ? lerp(v.rpm, 850 + load * 1250, 0.08) : lerp(v.rpm, 0, 0.1);
    v.fuelUsage = v.engineOn ? 6 + load * 38 : 0; v.fuel = Math.max(0, v.fuel - v.fuelUsage / 3600 * dt / v.fuelCap * 3);
    if (v.engineOn) v.hours += dt / 3600;
    this.env.minutes = (this.env.minutes + dt * 0.5) % 1440;
    for (const o of this.fleet) {
      if (!o.speed) continue; const dd = dir(o.h); o.x += dd[0] * o.speed / 3.6 * dt; o.z += dd[1] * o.speed / 3.6 * dt;
      if (o.id === 21 && (o.z > 220 || o.z < 40)) { o.h = o.z > 220 ? Math.PI : 0; o.x += 7; o.z = clamp(o.z, 40, 220); if (o.x > 560) o.x = 420; o.progress = Math.min(100, o.progress + 1); }
      if (o.id === 22) { if (o.x > 300 || o.x < 0) { o.h = o.x > 300 ? -Math.PI / 2 : Math.PI / 2; o.z += 12; o.x = clamp(o.x, 0, 300); if (o.z > 480) o.z = 330; } o.fill = Math.min(1, o.fill + dt / 900); if (o.fill >= 1) o.fill = 0.2; }
    }
  };
  SimGame.prototype.implPos = function (im) {
    const v = this.v, d = dir(v.h);
    if (im.pos === 'front') return [v.x + d[0] * im.offset, v.z + d[1] * im.offset];
    if (im.pos === 'rear') return [v.x - d[0] * im.offset, v.z - d[1] * im.offset];
    const hp = [v.x - d[0] * 1.2, v.z - d[1] * 1.2], di = dir(im.h); return [hp[0] - di[0] * im.offset, hp[1] - di[1] * im.offset];
  };

  /* ---------------- telemetria v2 (mesmo formato do mod) ---------------- */
  SimGame.prototype.telemetry = function () {
    const v = this.v, fu = f => ({ type: f.type, title: f.title, level: Math.round(f.level), cap: f.cap });
    return {
      v: 2, seq: this.seq++, session: this.session, sim: true,
      vehicle: {
        id: v.id, name: v.name, brand: v.brand, model: v.model, category: v.category, power: v.power, maxSpeed: v.maxSpeed, configs: v.configs, mod: null, sim: true,
        configFile: 'sim/' + v.key + '.xml', x: v.x, y: v.y, z: v.z, heading: v.h, speed: v.speed, steer: v.steer / 0.62, wheelRot: v.wheelRot, rpm: v.rpm,
        fuel: v.fuel, fuelCap: v.fuelCap, fuelUsage: v.fuelUsage, engineOn: v.engineOn, starting: v.starting > 0, pitch: v.pitch, roll: v.roll,
        lights: v.lights, beacon: v.beacon, turn: v.turn, horn: v.horn, cruise: { state: v.cruise.state, speed: v.cruise.speed },
        fourWD: v.fourWD, diffFront: v.diffFront, diffRear: v.diffRear, tires: { mode: v.tireMode, wheels: [['FL', v.tireBar[0]], ['FR', v.tireBar[1]], ['RL', v.tireBar[2]], ['RR', v.tireBar[3]]].map(([pos, bar]) => ({ pos, bar: +bar.toFixed(2) })) }, slip: Math.max(0, v.slip), engineLoad: v.load,
        turnedOn: v.on, pipe: v.pipe !== undefined && v.key === 'combine' ? { extended: v.pipe, progress: v.pipeP } : null, discharge: v.discharge,
        fillUnits: (v.fill || []).map(fu), hours: v.hours, damage: v.damage, wear: v.wear, caps: v.caps
      },
      implements: this.impls.map(im => ({
        id: im.id, name: im.name, brand: 'ONOOBI Sim', model: im.name.split(' (')[0], category: im.category, position: im.pos, width: im.width * (im.foldP > 0.95 ? 1 : 0.3),
        workWidth: im.width, lowered: im.lowered, lift: im.lift, turnedOn: im.on, fold: im.foldable ? { unfolded: im.unfolded, progress: im.foldP } : null,
        cover: this.has(im, 'cover') ? { open: im.cover } : null, discharge: im.discharge, heading: im.h, x: im.x, z: im.z, wx: im.x, wz: im.z, working: im.working,
        fillUnits: (im.fill || []).map(fu), seedType: im.seedTitle || null, sections: im.sectionsOn, caps: im.caps, configFile: 'sim/' + im.key + '.xml',
        mod: null, sim: true, hours: im.hours, damage: im.damage, wear: im.wear, offset: im.offset
      })),
      field: { id: 7, polygon: FIELD },
      others: this.fleet.map(o => Object.assign({}, o, { fuel: o.fuel, h: o.h })),
      env: this.env, acks: this.acks.slice(), override: this.override, safeStop: this.safeStop, emergency: !!this.emergency,
      pilot: { active: !!(this.drv.pilot && !this.override && !this.safeStop && !this.emergency), engage: this.drv.engage }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SimGame; else root.SimGame = SimGame;
})(typeof window !== 'undefined' ? window : this);
