/* =====================================================================
   GPS agrícola v2: padrões de linha (A-B, A+ por ângulo, curva adaptativa,
   contorno, circular), cabeceiras, bordaduras, promontórios, zonas de
   exclusão, desvio de obstáculos, controle de seções e piloto automático.
   O app planeja; o jogo (mod) ou o simulador fecham o laço da direção.
   ===================================================================== */
const PILOT_MODES = {
  assist: { name: 'Manual assistido', steer: false, turns: false, speedF: 1.0, la: 1.0, gain: 1.0, voice: 'normal' },
  semi: { name: 'Semi-automático', steer: true, turns: false, speedF: 1.0, la: 1.0, gain: 1.0, voice: 'normal' },
  auto: { name: 'Automático total', steer: true, turns: true, speedF: 1.0, la: 1.0, gain: 1.0, voice: 'normal' },
  extreme: { name: 'Precisão extrema', steer: true, turns: true, speedF: 0.9, la: 0.7, gain: 1.35, voice: 'normal' },
  beginner: { name: 'Modo iniciante', steer: true, turns: true, speedF: 0.8, la: 1.2, gain: 0.9, voice: 'verbose' },
  pro: { name: 'Modo profissional', steer: true, turns: true, speedF: 1.1, la: 0.9, gain: 1.1, voice: 'quiet' }
};
const PATTERNS = { ab: 'Linha A-B', angle: 'A+ por ângulo', curve: 'Curva adaptativa', contour: 'Contorno do talhão', pivot: 'Plantio circular' };
const MARKER_TYPES = {
  start: { name: 'Início de talhão', icon: '⚑' }, obstacle: { name: 'Obstáculo', icon: '▲' }, irregular: { name: 'Área irregular', icon: '◆' },
  fuel: { name: 'Abastecimento', icon: '⛽' }, ret: { name: 'Ponto de retorno', icon: '↩' }, attention: { name: 'Zona de atenção', icon: '!' }
};
function compass(h) { return ((180 - h * 57.29578) % 360 + 360) % 360; }
const headingFromCompass = deg => Math.PI - deg * Math.PI / 180;

const G = {
  pattern: null, aPending: null, inner: null, rings: [], cache: new Map(),
  pilot: false, paused: false, state: 'idle', k: 0, s: 1, prog: 1, engage: 0,
  path: null, pathEnd: 0, pathIdx: 0, ringIdx: 0, pathLen: 0, phase: 'lines', nextK: 0, nextS: 1, detours: [],
  xte: 0, xteRaw: 0, headErr: 0, lineK: 0, carrot: null, speedCmd: null, distHead: null, implInside: false,
  precision: 100, stability: 0, xteHist: [], pass: null, passes: [], lastPct: 0, aligned: false, prevBar: null, segAcc: 0,
  markers: Store.get('markers', []), exclusions: [], reflex: [], recording: null, recordKind: null, track: [], trackT: 0, curveRec: null,
  session: { start: Date.now(), fuel0: null, dist: 0, workTime: 0, speedSum: 0, speedN: 0 },
  aboveSpeedT: 0, offT: 0, headWarned: false, gapT: 0,

  get ab() { return this.pattern && (this.pattern.type === 'ab' || this.pattern.type === 'angle') ? this.pattern : null; },
  mode() { return PILOT_MODES[S.pilotMode] || PILOT_MODES.auto; },
  width() { return (T.impl && (T.impl.workWidth || T.impl.width)) || 3; },
  spacing() { return Math.max(0.5, this.width() * S.effWidthPct / 100 - S.overlapTol); },
  headWidth() { return S.headlandPasses * this.spacing() + S.safety; },
  fieldKey() { return 'f' + (T.field.id || 'x') + '_' + (T.field.poly ? T.field.poly.length : 0); },

  /* ---------- talhão ---------- */
  setField(poly, source) {
    T.field.poly = poly; T.field.source = source || T.field.source;
    this.exclusions = Store.get('excl_' + this.fieldKey(), []);
    Coverage.init(poly, this.exclusions); this.pattern = Store.get('pattern_' + this.fieldKey(), null); this.recalc(); Bus.emit('field');
  },
  recalc() {
    const f = T.field.poly; if (!f || f.length < 3) return;
    this.inner = S.headlandPasses > 0 || S.safety > 0 ? Geo.offset(f, this.headWidth()) : f.map(p => p.slice());
    this.rings = []; for (let i = 0; i < S.headlandPasses; i++) this.rings.push(Geo.offset(f, this.spacing() * (i + 0.5) + S.safety));
    this.reflex = Geo.reflexVertices(f); this.cache.clear();
    if (this.pattern) this.updateLine(true); Bus.emit('recalc');
  },
  addExclusion(poly, name) {
    if (!poly || poly.length < 3) return; this.exclusions.push({ id: Date.now(), name: name || ('Exclusão ' + (this.exclusions.length + 1)), poly });
    Store.set('excl_' + this.fieldKey(), this.exclusions); Coverage.setExclusions(this.exclusions); Bus.emit('markers');
    Alerts.push('info', 'Área de exclusão criada: as seções desligam sobre ela.', 'excl' + Date.now(), { px: false });
  },
  removeExclusion(id) { this.exclusions = this.exclusions.filter(z => z.id !== id); Store.set('excl_' + this.fieldKey(), this.exclusions); Coverage.setExclusions(this.exclusions); Bus.emit('markers'); },

  /* ---------- padrões de linha ---------- */
  setPattern(p, label) {
    this.pattern = p; this.cache.clear(); Store.set('pattern_' + this.fieldKey(), p);
    const lib = Store.get('lines_' + this.fieldKey(), []), js = JSON.stringify(p); if (!lib.some(x => JSON.stringify(x.p) === js)) { lib.unshift({ name: label || PATTERNS[p.type], p, at: Date.now() }); Store.set('lines_' + this.fieldKey(), lib.slice(0, 20)); } this.updateLine(true); Coverage.newPass();
    Alerts.push('info', `${label || PATTERNS[p.type]} criada${p.h != null ? ' — rumo ' + fmt(compass(p.h), 1) + '°' : ''}.`, 'pat' + Date.now(), { cat: 'passada' }); Bus.emit('ab');
  },
  markA() { const v = T.vehicle; if (!v) return; this.aPending = [v.x, v.z, v.h]; Alerts.push('info', 'Ponto A marcado. Avance e marque o ponto B.', 'A', { px: S.pilotMode === 'beginner', cat: 'passada' }); },
  markB() {
    const v = T.vehicle; if (!this.aPending) { toast('Marque o ponto A primeiro', 'warn'); return false; }
    if (Geo.dist(this.aPending, [v.x, v.z]) < 15) { toast('Distância A-B muito curta (mín. 15 m)', 'warn'); return false; }
    this.setAB([this.aPending[0], this.aPending[1]], Geo.heading(this.aPending, [v.x, v.z]), 'Linha A-B'); this.aPending = null; return true;
  },
  setAB(a, h, label, type) { const u = Geo.dir(h), n = Geo.left(h); this.setPattern({ type: type || 'ab', a, h, u, n }, label); },
  abFromAngle(deg) { const v = T.vehicle; this.setAB([v.x, v.z], headingFromCompass(deg), `A+ ${deg}°`, 'angle'); },
  abFromLongestEdge() {
    const e = Geo.longestEdge(T.field.poly); if (!e) return; const h = Geo.heading(e[0], e[1]), mid = Geo.mul(Geo.add(e[0], e[1]), 0.5);
    let n = Geo.left(h); if (!Geo.inside(Geo.add(mid, n), T.field.poly)) n = Geo.mul(n, -1);
    this.setAB(Geo.add(e[0], Geo.mul(n, this.headWidth() + this.spacing() / 2)), h, 'A-B pelo maior lado');
  },
  startCurve() { const v = T.vehicle; this.curveRec = [[v.x, v.z]]; toast('Gravando curva A+: dirija pela trajetória desejada', 'info'); Bus.emit('rec'); },
  stopCurve() {
    const r = this.curveRec; this.curveRec = null; Bus.emit('rec');
    if (!r || Geo.polylineLength(r) < 30) { toast('Curva muito curta (mín. 30 m)', 'warn'); return; }
    this.setPattern({ type: 'curve', base: Geo.extendPolyline(Geo.simplify(r, 0.25), 400) }, 'Curva adaptativa');
  },
  contourFromBoundary() {
    const f = T.field.poly, e = Geo.longestEdge(f); if (!e) return; const i = f.findIndex(p => p === e[0]);
    const chain = [f[(i - 1 + f.length) % f.length], f[i], f[(i + 1) % f.length], f[(i + 2) % f.length]];
    let base = Geo.extendPolyline(chain, 400), sd = Geo.signedDist(Geo.centroid(f), base);
    if (sd.d < 0) base = base.slice().reverse();
    const off = this.headWidth() + this.spacing() / 2;
    this.setPattern({ type: 'curve', base: Geo.offsetPolyline(base, off), contour: true }, 'Contorno do talhão');
  },
  pivotAt(c) { this.setPattern({ type: 'pivot', c: c || Geo.centroid(T.field.poly), r0: this.spacing() / 2 }, 'Plantio circular'); },
  clearAB() { this.pattern = null; this.aPending = null; this.setPilot(false, true); Store.set('pattern_' + this.fieldKey(), null); this.cache.clear(); Bus.emit('ab'); },

  /* lateral em relação à linha base (+ = esquerda) e tangente local */
  latOf(P) {
    const p = this.pattern; if (!p) return null;
    if (p.type === 'curve') { const sd = Geo.signedDist(P, p.base); return { lat: sd.d - S.offset, t: sd.t }; }
    if (p.type === 'pivot') { const r = Geo.dist(P, p.c) || 1e-6, n = [(P[0] - p.c[0]) / r, (P[1] - p.c[1]) / r]; return { lat: r - p.r0 - S.offset, t: [-n[1], n[0]] }; }
    return { lat: Geo.dot(Geo.sub(P, p.a), p.n) - S.offset, t: p.u };
  },
  /* geometria da linha k recortada na área útil: {pts, closed, len} */
  lineGeom(k) {
    if (!this.pattern) return null; if (this.cache.has(k)) return this.cache.get(k);
    const p = this.pattern, area = this.inner || T.field.poly, sp = this.spacing(); let g = null;
    if (p.type === 'curve') g = Geo.clipPolyline(Geo.offsetPolyline(p.base, k * sp + S.offset), area, false);
    else if (p.type === 'pivot') { const r = p.r0 + k * sp + S.offset; if (r > sp * 0.4) g = Geo.clipPolyline(Geo.circle(p.c, r, Math.max(48, Math.round(r * TAU / 3))), area, true); }
    else { const o = Geo.add(p.a, Geo.mul(p.n, k * sp + S.offset)), seg = Geo.lineSegment(o, p.u, area); if (seg) g = { pts: [Geo.add(o, Geo.mul(p.u, seg[0])), Geo.add(o, Geo.mul(p.u, seg[1]))], closed: false }; }
    if (g) g.len = Geo.polylineLength(g.pts);
    if (this.cache.size > 400) this.cache.clear(); this.cache.set(k, g); return g;
  },
  kRange() {
    const area = this.inner || T.field.poly, sp = this.spacing(); let lo = 1e9, hi = -1e9;
    for (const v of area) { const l = this.latOf(v); if (l) { lo = Math.min(lo, l.lat); hi = Math.max(hi, l.lat); } }
    let a = Math.floor(lo / sp) - 1, b = Math.ceil(hi / sp) + 1; if (this.pattern && this.pattern.type === 'pivot') a = Math.max(0, a);
    while (a < b && !this.lineGeom(a)) a++; while (b > a && !this.lineGeom(b)) b--; return [a, b];
  },
  updateLine(force) { const v = T.vehicle; if (!this.pattern || !v) return; const l = this.latOf([v.x, v.z]); if (force || this.state === 'idle' || !this.pilot) this.k = Math.round(l.lat / this.spacing()); this.lineK = this.k; },

  /* ---------- piloto ---------- */
  setPilot(on, silent) {
    if (on && !this.pattern) { toast('Crie uma linha (A-B, A+, curva, contorno ou circular) antes de ativar o piloto', 'warn'); Bus.emit('pilot'); return; }
    if (on && !T.vehicle) { toast('Nenhuma máquina conectada', 'warn'); return; }
    if (on && !Remote.has(T.vehicle, 'pilot') && this.mode().steer) { toast('Este veículo não aceita o piloto do app', 'warn'); return; }
    this.pilot = !!on; this.paused = false;
    if (on) {
      this.engage++; const v = T.vehicle; this.updateLine(true);
      const l = this.latOf([v.x, v.z]); this.s = Geo.dot(Geo.dir(v.h), l.t) >= 0 ? 1 : -1;
      this.prog = this.pattern.type === 'pivot' ? (S.workSide > 0 ? 1 : -1) : S.workSide * this.s;
      if (!this.lineGeom(this.k + this.prog) && this.lineGeom(this.k - this.prog)) { this.prog = -this.prog; toast('Sentido invertido: o talhão continua do outro lado', 'info'); }
      this.phase = (S.headlandOrder === 'before' && this.rings.length) ? 'rings' : 'lines';
      if (this.phase === 'rings') this.startRing(0);
      else if (S.firstPass !== 'atual') {
        const [a, b] = this.kRange(), k0 = S.firstPass === 'inicio' ? a : b; this.prog = k0 === a ? 1 : -1;
        this.transitionToLine(k0, this.s);
      } else this.startLine(this.k, this.s, false);
      if (!T.impl.on && Remote.has(T.impl, 'turnOn')) setImplOn(true, true);
      if (!silent) Alerts.push('info', `Piloto ativado — ${this.mode().name}.`, 'pilotOn', { cat: 'passada' });
    } else { this.state = 'idle'; this.path = null; this.speedCmd = null; Auto.speedOverride = null; if (!silent) Alerts.push('info', 'Piloto desativado.', 'pilotOff', { px: false }); }
    Bus.emit('pilot');
  },
  togglePause() { if (!this.pilot) return; this.paused = !this.paused; toast(this.paused ? 'Operação pausada' : 'Operação retomada', 'info'); Bus.emit('pilot'); },
  orient(g, s) {
    let pts = g.pts.slice(); if (s < 0) pts.reverse();
    if (g.closed) { const v = T.vehicle; let bi = 0, bd = 1e9; pts.forEach((p, i) => { const d = Geo.dist(p, [v.x, v.z]); if (d < bd) { bd = d; bi = i; } }); pts = pts.slice(bi).concat(pts.slice(0, bi + 1)); }
    return pts;
  },
  buildPath(pts, closed) {
    const ext = closed ? 0 : 40, base = closed ? pts : Geo.extendPolyline(pts, ext);
    // densifica a 1 m para desvios suaves
    const dense = []; for (let i = 0; i < base.length - 1; i++) { const a = base[i], b = base[i + 1], n = Math.max(1, Math.ceil(Geo.dist(a, b))); for (let k = 0; k < n; k++) dense.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
    dense.push(base[base.length - 1].slice());
    this.detours = this.applyObstacles(dense);
    this.path = dense; this.pathLen = Geo.polylineLength(dense); this.pathEnd = this.pathLen - ext; this.pathIdx = 0;
  },
  /* desvio de obstáculos: curva suave contornando marcações do tipo obstáculo */
  applyObstacles(pts) {
    const out = [], w = this.width(); let acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Geo.dist(pts[i - 1], pts[i]));
    for (const m of this.markers.filter(m => m.type === 'obstacle')) {
      const sd = Geo.signedDist([m.x, m.z], pts); if (Math.abs(sd.d) > w / 2 + 2.5) continue;
      const side = sd.d > 0 ? -1 : 1, D = (w / 2 + 3 - Math.abs(sd.d)) * side, W = 20;
      for (let i = 0; i < pts.length; i++) { const x = (acc[i] - sd.s) / W; if (Math.abs(x) < 1) { const t = Geo.tangentAt(pts, Math.min(i, pts.length - 2)), n = [t[1], -t[0]], b = Math.cos(x * Math.PI / 2) ** 2; pts[i] = Geo.add(pts[i], Geo.mul(n, D * b)); } }
      out.push({ s0: sd.s - W, s1: sd.s + W, id: m.id });
      Alerts.push('info', `Desvio de obstáculo programado nesta passada (${m.label}).`, 'det' + m.id + this.k, { cat: 'passada', cooldown: 30 });
    }
    return out;
  },
  startLine(k, s, announce = true) {
    const g = this.lineGeom(k); if (!g) { this.finishLines(); return false; }
    this.k = k; this.s = s; this.closedLine = g.closed; this.buildPath(this.orient(g, s), g.closed);
    this.state = 'line'; this.aligned = false; this.headWarned = false; this.beginPass();
    if (announce && this.mode().voice !== 'quiet') Alerts.push('info', `Nova passada iniciada — linha ${k}.`, 'pass' + k, { cooldown: 3, cat: 'passada' });
    Bus.emit('lineStart', k); return true;
  },
  finishLines() {
    if (this.phase === 'lines' && S.headlandOrder === 'after' && this.rings.length) { this.phase = 'rings'; this.startRing(0); return; }
    this.state = 'done'; this.speedCmd = 0; this.pilot = false;
    Alerts.push('info', `${T.impl.opName || 'Operação'} concluída no talhão.`, 'done', { cat: 'conclusao', vars: {} }); Bus.emit('fieldDone'); Bus.emit('pilot');
  },
  startRing(i) {
    if (i >= this.rings.length) {
      if (S.headlandOrder === 'before') { this.phase = 'lines'; this.updateLine(true); const v = T.vehicle, l = this.latOf([v.x, v.z]); this.s = Geo.dot(Geo.dir(v.h), l.t) >= 0 ? 1 : -1; this.prog = S.workSide * this.s; this.transitionToLine(this.k, this.s); }
      else this.finishLines(); return;
    }
    const ring = this.rings[i], v = T.vehicle; let best = 0, bd = 1e9;
    ring.forEach((p, j) => { const d = Geo.dist(p, [v.x, v.z]); if (d < bd) { bd = d; best = j; } });
    let pts = ring.slice(best).concat(ring.slice(0, best)); pts.push(pts[0].slice());
    if (Geo.dot(Geo.dir(v.h), Geo.sub(pts[1], pts[0])) < 0) pts = pts.reverse();
    this.ringIdx = i; this.path = pts; this.pathLen = Geo.polylineLength(pts); this.pathEnd = this.pathLen; this.pathIdx = 0; this.detours = []; this.state = 'contour'; this.beginPass();
    Alerts.push('info', `Bordadura — volta ${i + 1} de ${this.rings.length}.`, 'ring' + i, { cooldown: 2, cat: 'passada' });
  },
  transitionToLine(k, s) {
    const g = this.lineGeom(k); if (!g) { this.finishLines(); return; }
    const v = T.vehicle, hitch = Math.max(2, Math.abs(T.impl.hitch || 2)), pts = this.orient(g, s);
    let p1, h1;
    if (g.closed) { p1 = Geo.pointAtS(pts, 10); h1 = Geo.heading(p1, Geo.pointAtS(pts, 12)); }
    else { const t = Geo.tangentAt(pts, 0); p1 = Geo.sub(pts[0], Geo.mul(t, hitch + 2)); h1 = Math.atan2(t[0], t[1]); }
    const R = S.turnRadius || T.impl.radius || 7, reach = g.closed ? Math.max(4, Geo.dist(p1, [v.x, v.z]) * 0.5) : (S.turnStyle === 'omega' ? R * 2.1 : Math.max(R * 1.25, this.spacing() * 0.55));
    this.path = Geo.turnPath([v.x, v.z], v.h, p1, h1, reach); this.pathLen = Geo.polylineLength(this.path); this.pathEnd = this.pathLen; this.pathIdx = 0; this.detours = [];
    this.state = 'turn'; this.nextK = k; this.nextS = s; this.turnT0 = now(); Bus.emit('turnStart');
  },
  beginPass() {
    if (this.pass && this.pass.n > 20) this.closePass(); Coverage.newPass();
    this.pass = { k: this.k, state: this.state, t0: now(), n: 0, sumAbs: 0, sum: 0, sign: 0, flips: 0, spd: 0, newC: 0, ovC: 0 };
  },
  closePass() {
    const p = this.pass; if (!p || p.n < 20) return;
    const mean = p.sum / p.n, mabs = p.sumAbs / p.n, spd = p.spd / p.n, rec = (T.impl.speed || 10) * this.mode().speedF;
    const ov = p.newC + p.ovC ? p.ovC / (p.newC + p.ovC) * 100 : 0, flipsPerMin = p.flips / Math.max(0.1, (now() - p.t0) / 60), issues = [];
    if (spd > rec * 1.12) issues.push('muito rápido'); if (spd < rec * 0.7) issues.push('muito lento'); if (mabs > 0.12) issues.push('torto'); if (ov > 6) issues.push('excesso de sobreposição');
    const score = Math.round(clamp(100 - mabs * 180 - Math.max(0, ov - 2) * 2.5 - Math.abs(spd - rec) / rec * 40, 0, 100));
    const r = { k: p.k, kind: p.state === 'contour' ? 'Bordadura' : 'Passada', mean, mabs, spd, ov, flipsPerMin, score, issues, dur: now() - p.t0, at: Date.now() };
    this.passes.unshift(r); if (this.passes.length > 60) this.passes.pop();
    const last = this.passes.slice(0, 3);
    if (last.length === 3) {
      const bias = last.reduce((a, x) => a + x.mean, 0) / 3;
      if (last.every(x => Math.sign(x.mean) === Math.sign(bias)) && Math.abs(bias) > 0.06) Alerts.push('warn', `Padrão ruim: desvio sistemático de ${fmt(Math.abs(bias) * 100, 0)} cm. Ajuste o offset em ${fmt(-bias * 100, 0)} cm.`, 'bias', { cooldown: 60, cat: 'qualidade' });
      if (last.every(x => x.flipsPerMin > 14)) Alerts.push('warn', 'Padrão ruim: zigue-zague nas passadas. Reduza a sensibilidade de correção.', 'zig', { cooldown: 60, cat: 'qualidade' });
      if (last.every(x => x.ov > 6)) Alerts.push('warn', 'Padrão ruim: sobreposição constante. Aumente a largura efetiva ou reduza a tolerância.', 'ovp', { cooldown: 60, cat: 'qualidade' });
    }
    Bus.emit('pass', r);
  },

  /* ---------- atualização ---------- */
  update(dt) {
    const v = T.vehicle; if (!v) return; const P = [v.x, v.z], m = this.mode(), sp = this.spacing();
    if (!Sync.mirror) { this.carrot = null; this.speedCmd = null; this.distHead = null; }
    const recSpeed = (T.impl.speed || 10) * m.speedF, turnSpeed = Math.min(S.turnSpeed || 7, recSpeed);
    if (this.pattern) {
      const l = this.latOf(P);
      if (!this.pilot || this.state === 'idle' || this.state === 'done') this.k = Math.round(l.lat / sp);
      const k = (this.state === 'turn' || this.state === 'await') ? this.nextK : this.k, sDir = Geo.dot(Geo.dir(v.h), l.t) >= 0 ? 1 : -1;
      this.lineK = k; this.xteRaw = l.lat - k * sp;
      if (this.state !== 'contour') this.xte = this.xteRaw * sDir;
      this.headErr = wrapPi(v.h - Math.atan2(l.t[0] * sDir, l.t[1] * sDir)) * 57.3;
    }
    const LA = Math.max(2.5, S.lookahead * m.la * (0.7 + v.speed / 30) / (S.sensitivity * m.gain));
    if (this.pilot && !this.paused && this.pattern && this.path && !Sync.mirror) {
      const pr = Geo.projectPolyline(P, this.path, Math.max(0, this.pathIdx - 3)); this.pathIdx = pr.i; const sNow = pr.s;
      this.carrot = Geo.pointAtS(this.path, sNow + LA);
      if (this.state === 'line') {
        const remain = this.pathEnd - sNow; this.distHead = this.closedLine ? null : remain;
        this.inDetour = this.detours.some(d => sNow > d.s0 && sNow < d.s1);
        this.speedCmd = S.autoSpeed && remain < 18 && !this.closedLine ? recSpeed * 0.65 : recSpeed;
        if (!this.aligned && Math.abs(this.xte) < 0.05 && Math.abs(this.headErr) < 3) { this.aligned = true; Bus.emit('aligned'); if (m.voice === 'verbose') Alerts.push('info', 'Linha alinhada com sucesso.', 'aligned', { cooldown: 20, cat: 'passada' }); }
        if (!this.closedLine && remain < 32 && !this.headWarned && S.headlandAssist) { this.headWarned = true; if (m.voice !== 'quiet') Alerts.push('info', 'Cabeceira próxima, prepare-se para manobra.', 'head', { cooldown: 8, cat: 'cabeceira', vars: {} }); }
        const hitch = Math.max(1, Math.abs(T.impl.hitch || 1));
        if (remain < -hitch || (this.closedLine && remain < 1)) {
          this.closePass(); Bus.emit('lineEnd');
          const nk = this.k + this.prog, ns = this.closedLine ? this.s : -this.s;
          if (m.turns) this.transitionToLine(nk, ns);
          else { this.state = 'await'; this.nextK = nk; this.nextS = ns; Sim.manualSpeed = 5; Alerts.push('warn', 'Fim da passada: faça a manobra. O piloto reengata ao alinhar na próxima linha.', 'semi', { cooldown: 5, cat: 'cabeceira' }); }
        }
      } else if (this.state === 'turn') {
        this.speedCmd = turnSpeed;
        if (this.pathLen - sNow < 1.5 || now() - this.turnT0 > 90) { this.startLine(this.nextK, this.nextS); Bus.emit('turnDone'); }
      } else if (this.state === 'contour') {
        this.speedCmd = recSpeed * 0.85; this.xte = pr.d * (Geo.dot(Geo.sub(pr.q, P), Geo.left(v.h)) > 0 ? -1 : 1);
        if (this.pathLen - sNow < 2) { this.closePass(); this.startRing(this.ringIdx + 1); }
      }
    }
    if (this.pilot && this.state === 'await' && this.pattern && !Sync.mirror) {
      const l = this.latOf(P), sDir = Geo.dot(Geo.dir(v.h), l.t) >= 0 ? 1 : -1, kk = Math.round(l.lat / sp);
      if (kk === this.nextK && sDir === this.nextS && Math.abs(l.lat - kk * sp) < 1.2 && Math.abs(this.headErr) < 20) { Sim.manualSpeed = 0; this.engage++; this.startLine(this.nextK, this.nextS); Alerts.push('info', 'Piloto reengatado.', 'reengage', { cooldown: 3, cat: 'passada' }); }
    }
    if (this.pilot && this.paused) { this.speedCmd = 0; }
    if (this.pilot && !m.steer && this.state !== 'turn') this.speedCmd = null;
    if (this.distHead == null && this.inner && v.speed > 0.5 && !(this.pilot && this.closedLine)) {
      const hits = Geo.lineHits(P, Geo.dir(v.h), this.inner).filter(x => x > 0); if (hits.length && Geo.inside(P, this.inner)) this.distHead = hits[0];
    }
    this.automateImplement(dt); this.analyze(dt, recSpeed);
  },

  /* ---------- seções e levante automático ---------- */
  sectionGeom() {
    const im = T.impl, v = T.vehicle, n = Math.max(1, im.sections || 1), w = im.width; let c;
    if (im.wx != null && !isNaN(im.wx)) c = [im.wx, im.wz];
    else if (im.hitch > 0) { const hp = Geo.sub([v.x, v.z], Geo.mul(Geo.dir(v.h), 1.2)); c = Geo.sub(hp, Geo.mul(Geo.dir(im.h), im.hitch)); }
    else c = Geo.add([v.x, v.z], Geo.mul(Geo.dir(v.h), -im.hitch));
    const l = Geo.left(im.h), secs = [];
    for (let i = 0; i < n; i++) { const a = -w / 2 + w * i / n, b = -w / 2 + w * (i + 1) / n; secs.push([Geo.add(c, Geo.mul(l, a)), Geo.add(c, Geo.mul(l, b))]); }
    return { c, secs };
  },
  obstacleNear(p) { return this.markers.some(m => m.type === 'obstacle' && Geo.dist(p, [m.x, m.z]) < 3); },
  automateImplement(dt) {
    const im = T.impl, v = T.vehicle; if (!im.width || !v) { im.sectionsOn = []; this.prevBar = null; return; }
    const geo = this.sectionGeom();
    const area = this.pilot && this.state === 'contour' ? T.field.poly : (this.pilot && this.pattern ? (this.inner || T.field.poly) : T.field.poly);
    const turning = this.pilot && (this.state === 'turn' || this.state === 'await');
    this.implInside = !turning && Geo.inside(geo.c, area);
    if (S.autoLift && !Sync.mirror && im.on !== false && !Auto.controlsImplement && T.live && Remote.has(im, 'lower')) { if (this.implInside !== im.lowered && (this.pilot || im.on)) setImplLowered(this.implInside, true); }
    const fwd = Geo.mul(Geo.dir(im.h), 1.0);
    im.sectionsOn = geo.secs.map(([a, b]) => {
      if (!im.lowered || !im.on || v.speed < 0.3) return false;
      const mid = Geo.add(Geo.mul(Geo.add(a, b), 0.5), fwd);
      if (Coverage.isExcluded(mid[0], mid[1]) || this.obstacleNear(mid)) return false;
      if (S.sectionControl) { if (!Geo.inside(mid, area) && this.state !== 'contour') return false; if (Coverage.coveredByOther(mid[0], mid[1])) return false; }
      return true;
    });
    if (this.prevBar && this.prevBar.length === geo.secs.length) {
      let nC = 0, oC = 0, lo = -1, hi = -1;
      geo.secs.forEach((s, i) => { if (!im.sectionsOn[i]) return; const p = this.prevBar[i]; const r = Coverage.paintQuad([p[0], p[1], s[1], s[0]]); nC += r.newC; oC += r.ovC; if (lo < 0) lo = i; hi = i; });
      if (this.pass) { this.pass.newC += nC; this.pass.ovC += oC; }
      this.segAcc += Geo.dist(this.prevBar[0][0], geo.secs[0][0]);
      if (lo >= 0) {
        if (!this.segStart) this.segStart = { a: geo.secs[lo][0], b: geo.secs[hi][1], n: 0, o: 0 };
        this.segStart.n += nC; this.segStart.o += oC;
        if (this.segAcc > 1.6) { Coverage.segments.push({ q: [this.segStart.a, this.segStart.b, geo.secs[hi][1], geo.secs[lo][0]], ov: this.segStart.o > (this.segStart.n + this.segStart.o) * 0.35 }); if (Coverage.segments.length > 7000) Coverage.segments.shift(); this.segStart = { a: geo.secs[lo][0], b: geo.secs[hi][1], n: 0, o: 0 }; this.segAcc = 0; }
      } else { this.segStart = null; this.segAcc = 0; }
      if (oC > 30 && this.pilot) Alerts.push('warn', 'Sobreposição detectada.', 'ov', { cooldown: 25, cat: 'qualidade' });
    }
    this.prevBar = geo.secs.map(s => [s[0].slice(), s[1].slice()]);
  },

  /* ---------- análise contínua ---------- */
  analyze(dt, recSpeed) {
    const v = T.vehicle, im = T.impl, P = [v.x, v.z];
    if (this.pattern && (this.state === 'line' || !this.pilot) && !this.inDetour) {
      this.xteHist.push(this.xte); if (this.xteHist.length > 150) this.xteHist.shift();
      const mean = this.xteHist.reduce((a, b) => a + b, 0) / this.xteHist.length;
      this.stability = Math.sqrt(this.xteHist.reduce((a, b) => a + (b - mean) ** 2, 0) / this.xteHist.length);
      this.precision = lerp(this.precision, clamp(100 - Math.abs(this.xte) * 100 * 2.2, 0, 100), 0.1);
    }
    if (this.pass && im.lowered && v.speed > 1 && !this.inDetour) { const p = this.pass; p.n++; p.sumAbs += Math.abs(this.xte); p.sum += this.xte; p.spd += v.speed; const sg = Math.sign(this.xte); if (Math.abs(this.xte) > 0.03 && sg !== p.sign) { if (p.sign) p.flips++; p.sign = sg; } }
    if (im.lowered && v.speed > recSpeed * 1.15) { this.aboveSpeedT += dt; if (this.aboveSpeedT > 2.5) Alerts.push('warn', `Velocidade acima do ideal para ${(im.opName || 'operação').toLowerCase()} (${fmt(recSpeed, 0)} km/h).`, 'spd', { cooldown: 30, cat: 'velocidade' }); } else this.aboveSpeedT = 0;
    if (this.pattern && im.lowered && Math.abs(this.xte) > 0.35 && this.state !== 'turn' && !this.inDetour && (!this.pilot || this.aligned)) { this.offT += dt; if (this.offT > 2) Alerts.push('warn', 'Implemento fora da faixa — corrija a trajetória.', 'off', { cooldown: 20, cat: 'qualidade' }); } else this.offT = 0;
    const st = Coverage.stats(), step = Math.floor(st.pct / 10) * 10;
    if (step >= 10 && step > this.lastPct) { this.lastPct = step; Alerts.push('info', `${im.opName || 'Operação'} concluído em ${step}%.`, 'pct' + step, { cat: 'progresso', vars: { op: im.opName || 'Operação', pct: step } }); }
    if (v.fuel != null && v.fuel < 0.15) Alerts.push('warn', `Combustível baixo: ${fmt(v.fuel * 100, 0)}%.`, 'fuel', { cooldown: 120, cat: 'combustivel', vars: { pct: fmt(v.fuel * 100, 0) } });
    for (const u of [...(im.fillUnits || [])]) if (u.cap > 0 && !/DIESEL|DEF|AIR/i.test(u.type) && u.level / u.cap < 0.1 && /plantio|semeadura|pulveriz|aduba|calc/.test(im.op)) Alerts.push('warn', `${im.name}: ${u.title || u.type} em ${fmt(u.level / u.cap * 100, 0)}%.`, 'low' + u.type, { cooldown: 90, cat: 'insumos', vars: { equip: (im.model || im.name || '').split(' (')[0], pct: fmt(u.level / u.cap * 100, 0), insumo: (u.title || u.type).toLowerCase() } });
    if (v.speed > 1) {
      const d = Geo.dir(v.h), l = Geo.left(v.h);
      for (const m of this.markers) {
        const r = Geo.sub([m.x, m.z], P), ahead = Geo.dot(r, d), lat = Math.abs(Geo.dot(r, l));
        if (ahead > 0 && ahead < 28 && lat < (im.width || 3) / 2 + 3) {
          if (m.type === 'obstacle') { if (!this.inDetour) Bus.emit('obstacle', m); Alerts.push(this.inDetour ? 'info' : 'crit', this.inDetour ? 'Desviando de obstáculo.' : `Obstáculo à frente a ${fmt(ahead, 0)} m!`, 'obs' + m.id, { cooldown: 15, cat: 'qualidade' }); }
          else if (m.type === 'attention' || m.type === 'irregular') Alerts.push('warn', `Zona de atenção à frente: ${m.label || ''}`, 'att' + m.id, { cooldown: 30, cat: 'qualidade' });
        }
      }
      for (const rv of this.reflex) { const r = Geo.sub(rv.p, P), ahead = Geo.dot(r, d), lat = Math.abs(Geo.dot(r, l)); if (ahead > 0 && ahead < 38 && lat < (im.width || 3) + 6) Alerts.push('info', 'Área irregular detectada à frente.', 'irr' + rv.i, { cooldown: 45, cat: 'qualidade' }); }
    }
    this.gapT += dt;
    if (this.gapT > 1.5) { this.gapT = 0; const before = Coverage.gapCells, n = this.pattern && this.pattern.n ? this.pattern.n : (this.pattern && this.pattern.type !== 'ab' ? null : null); Coverage.scanGaps(n || (this.pattern ? Geo.left(T.vehicle.h) : null)); if (Coverage.gapCells - before > 40) Alerts.push('warn', `Falha detectada na cobertura (${fmt((Coverage.gapCells - before) * 0.25, 0)} m²).`, 'gap', { cooldown: 30, cat: 'qualidade' }); }
    this.trackT += dt; const ses = this.session; if (ses.fuel0 == null && v.fuel != null) ses.fuel0 = v.fuel;
    ses.dist += v.speed / 3.6 * dt; if (im.lowered && v.speed > 1) { ses.workTime += dt; ses.speedSum += v.speed; ses.speedN++; }
    if (this.trackT > 0.8) {
      this.trackT = 0; this.track.push({ t: Date.now(), x: v.x, z: v.z, h: v.h, v: v.speed, xte: this.xte, w: im.lowered ? 1 : 0 }); if (this.track.length > 20000) this.track.shift();
      if (this.recording) { const last = this.recording[this.recording.length - 1]; if (!last || Geo.dist(last, P) > 2) this.recording.push(P.slice()); }
      if (this.curveRec) { const last = this.curveRec[this.curveRec.length - 1]; if (Geo.dist(last, P) > 1.5) this.curveRec.push(P.slice()); }
    }
  },
  efficiencyNow() {
    const p = this.pass, rec = (T.impl.speed || 10) * this.mode().speedF; if (!p || p.n < 10) return { score: null, issues: [] };
    const mabs = p.sumAbs / p.n, spd = p.spd / p.n, ov = p.newC + p.ovC ? p.ovC / (p.newC + p.ovC) * 100 : 0, issues = [];
    if (spd > rec * 1.12) issues.push('muito rápido'); if (spd < rec * 0.7) issues.push('muito lento'); if (mabs > 0.12) issues.push('torto'); if (ov > 6) issues.push('excesso de sobreposição'); if (Coverage.gapCells > 40) issues.push('falhas na área');
    return { score: Math.round(clamp(100 - mabs * 180 - Math.max(0, ov - 2) * 2.5 - Math.abs(spd - rec) / rec * 40, 0, 100)), issues, mabs, spd, ov };
  },

  /* ---------- marcações e gravações ---------- */
  addMarker(type, label, at) {
    const v = T.vehicle, p = at || [v.x, v.z];
    const m = { id: Date.now(), type, label: label || MARKER_TYPES[type].name, x: p[0], z: p[1] };
    this.markers.push(m); Store.set('markers', this.markers); this.cache.clear(); Alerts.push('info', `${MARKER_TYPES[type].name} marcado.`, 'mk' + m.id, { px: false }); Bus.emit('markers');
  },
  removeMarker(id) { this.markers = this.markers.filter(m => m.id !== id); Store.set('markers', this.markers); Bus.emit('markers'); },
  startRecording(kind) { this.recording = [[T.vehicle.x, T.vehicle.z]]; this.recordKind = kind || 'field'; toast(kind === 'exclusion' ? 'Gravando área de exclusão: contorne a área dirigindo' : 'Gravando contorno: dirija pela borda do talhão', 'info'); Bus.emit('rec'); },
  stopRecording() {
    const r = this.recording, kind = this.recordKind; this.recording = null; Bus.emit('rec');
    if (!r || r.length < 6) { toast('Contorno muito curto — não aplicado', 'warn'); return; }
    const poly = Geo.simplify(r, 1.0);
    if (kind === 'exclusion') { if (Math.abs(Geo.area(poly)) < 30) return toast('Área muito pequena', 'warn'); return this.addExclusion(poly); }
    if (Math.abs(Geo.area(poly)) < 2000) { toast('Área gravada muito pequena', 'warn'); return; }
    this.setField(poly, 'gravado'); Alerts.push('info', `Contorno gravado: ${fmt(Math.abs(Geo.area(poly)) / 1e4, 2)} ha.`, 'rec');
  }
};
