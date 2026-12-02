/* =====================================================================
   Várias telas, um conjunto: uma tela PRINCIPAL (pilota, automatiza,
   fala no rádio) e telas ESPELHO (mostram tudo e enviam comandos).
   Simulador: abas/janelas do mesmo navegador (BroadcastChannel).
   FS25: qualquer aparelho pareado na mesma ponte (SSE).
   ===================================================================== */
const G_FWD = ['setPattern', 'setPilot', 'togglePause', 'markA', 'markB', 'abFromAngle', 'abFromLongestEdge', 'clearAB', 'contourFromBoundary', 'pivotAt', 'startCurve', 'stopCurve', 'addMarker', 'removeMarker', 'addExclusion', 'removeExclusion', 'recalc', 'startRecording', 'stopRecording'];
const A_FWD = ['stopAll', 'emergency', 'release', 'startSequence'];
const GUIDE_KEYS = ['effWidthPct', 'overlapTol', 'offset', 'headlandPasses', 'headlandOrder', 'safety', 'workSide', 'firstPass', 'pilotMode', 'turnRadius', 'turnStyle', 'lookahead', 'sensitivity', 'workSpeed', 'turnSpeed', 'speedLimit', 'sectionControl', 'autoLift', 'autoSpeed', 'opMode'];
const Sync = {
  id: Math.random().toString(36).slice(2, 10), base: Math.floor(Math.random() * 9e5) * 1000 + 1e6, mirror: false, chan: null, verP: 0, lastG: 0, lastTel: 0, sentVer: {}, leaderT: 0,
  label() { return this.mirror ? 'Espelho' : 'Principal'; },
  /* ---------------- simulador: eleição por localStorage + BroadcastChannel ---------------- */
  startSim() {
    if (!this.chan && window.BroadcastChannel) { this.chan = new BroadcastChannel('onoobi-agro-sim'); this.chan.onmessage = e => this.onMsg(e.data); }
    this.elect(true); if (!this.timer) this.timer = setInterval(() => S.source === 'sim' && this.elect(false), 800);
  },
  readLeader() { try { return JSON.parse(localStorage.getItem('anp2_simLeader') || 'null'); } catch (e) { return null; } },
  elect(first) {
    const L = this.readLeader(), fresh = L && Date.now() - L.t < 2500, mine = L && L.id === this.id;
    const want = S.screenRole === 'espelho' ? false : S.screenRole === 'principal' ? true : (!fresh || mine);
    if (want) { try { localStorage.setItem('anp2_simLeader', JSON.stringify({ id: this.id, t: Date.now() })); } catch (e) {} if (!Link.sim || first) this.becomeLeader(); }
    else if (!this.mirror || first) this.becomeMirror();
  },
  becomeLeader() {
    const was = this.mirror; this.mirror = false;
    if (!Link.sim) {
      Link.sim = new SimGame({ setup: Store.get('simSetup', 'plantio') });
      if (was && T.vehicle) { const v = Link.sim.v; v.x = T.vehicle.x; v.z = T.vehicle.z; v.h = T.vehicle.h; Link.sim.impls.forEach(i => i.h = v.h); }
      ingest(Link.sim.telemetry());
    }
    Bus.emit('role');
  },
  becomeMirror() { this.mirror = true; Link.sim = null; Bus.emit('role'); },
  pubTel(tel) { if (!this.chan) return; const t = now(); if (t - this.lastTel < 0.05) return; this.lastTel = t; this.chan.postMessage({ type: 'tel', d: tel }); this.pubG(); },
  pubManual() { if (this.chan && (Sim.steerInput || Sim.manualSpeed !== this.lastMs)) { this.lastMs = Sim.manualSpeed; this.chan.postMessage({ type: 'manual', steer: Sim.steerInput, speed: Sim.manualSpeed }); } },
  simCmd(c) { if (Link.sim) Link.sim.command(c); else if (this.chan) this.chan.postMessage({ type: 'cmd', c }); },
  onMsg(m) {
    if (m.type === 'tel' && this.mirror) ingest(m.d);
    else if (m.type === 'g' && this.mirror) this.applyG(m.g);
    else if (m.type === 'cmd' && Link.sim) Link.sim.command(m.c);
    else if (m.type === 'manual' && Link.sim) { Sim.steerInput = m.steer; Sim.manualSpeed = m.speed; }
    else if (m.type === 'ui' && !this.mirror) this.exec(m.a, m.args);
  },
  /* ---------------- ponte: a primeira tela vira principal ---------------- */
  onHello() { if (S.screenRole !== 'espelho') Link.api('/api/role', { claim: true, force: S.screenRole === 'principal' }).catch(() => {}); },
  onRole(r) { const me = Link.hello && Link.hello.session; this.mirror = !!(r.principal && r.principal !== me); if (!r.principal && S.screenRole !== 'espelho' && Link.connected) this.onHello(); Bus.emit('role'); },
  onBridge(m) { const me = Link.hello && Link.hello.session; if (m.from === me) return; if (m.kind === 'g' && this.mirror) this.applyG(m.data); if (m.kind === 'ui' && !this.mirror) this.exec(m.data.a, m.data.args); },
  /* ---------------- envio de ações e de estado ---------------- */
  ui(a, args) {
    toast('Enviado para a tela principal', 'info', 1500);
    if (S.source === 'sim') { if (this.chan) this.chan.postMessage({ type: 'ui', a, args }); }
    else Link.api('/api/sync', { kind: 'ui', data: { a, args } }).catch(e => toast(e.message, 'warn'));
  },
  exec(a, args) {
    try {
      if (a === 'set') { S[args[0]] = args[1]; saveSettings(); if (['effWidthPct', 'overlapTol', 'headlandPasses', 'safety'].includes(args[0])) G.recalc(); else G.cache.clear(); deriveWorkTool(); syncSettingsUI(); return; }
      if (a.startsWith('auto.')) return Auto['_' + a.slice(5)](...(args || []));
      return G['_' + a](...(args || []));
    } catch (e) { Diag.appError(e); }
  },
  snapshot(full) {
    const g = { pilot: G.pilot, paused: G.paused, state: G.state, k: G.k, s: G.s, prog: G.prog, nextK: G.nextK, nextS: G.nextS, carrot: G.carrot, distHead: G.distHead, aligned: G.aligned, engage: G.engage,
      inDetour: G.inDetour, closedLine: G.closedLine, autoRun: Auto.run ? { name: Auto.run.profile.name, i: Auto.run.i, steps: Auto.run.profile.sequence.steps } : null, set: {} };
    GUIDE_KEYS.forEach(k => g.set[k] = S[k]);
    const vers = { pattern: JSON.stringify(G.pattern), markers: JSON.stringify(G.markers), excl: JSON.stringify(G.exclusions), path: G.path ? G.path.length + ':' + (G.path[0] || []).join() : '', passes: G.passes.length };
    for (const [k, v] of Object.entries(vers)) if (full || this.sentVer[k] !== v) { this.sentVer[k] = v; g[k] = k === 'pattern' ? G.pattern : k === 'markers' ? G.markers : k === 'excl' ? G.exclusions : k === 'path' ? G.path : G.passes.slice(0, 20); }
    return g;
  },
  pubG() {
    const t = now(); if (t - this.lastG < (S.source === 'sim' ? 0.1 : 0.2)) return; this.lastG = t; const full = t - (this.lastFull || 0) > 3; if (full) this.lastFull = t;
    const g = this.snapshot(full);
    if (S.source === 'sim') { if (this.chan) this.chan.postMessage({ type: 'g', g }); }
    else if (Link.connected && Link.hello) Link.api('/api/sync', { kind: 'g', data: g }).catch(() => {});
  },
  applyG(g) {
    Object.assign(G, { pilot: g.pilot, paused: g.paused, state: g.state, k: g.k, s: g.s, prog: g.prog, nextK: g.nextK, nextS: g.nextS, carrot: g.carrot, distHead: g.distHead, aligned: g.aligned, engage: g.engage, inDetour: g.inDetour, closedLine: g.closedLine });
    let recalc = false; for (const [k, v] of Object.entries(g.set || {})) if (S[k] !== v) { S[k] = v; recalc = true; }
    if (recalc) { G.recalc(); deriveWorkTool(); }
    if ('pattern' in g) { G.pattern = g.pattern; G.cache.clear(); Bus.emit('ab'); }
    if ('markers' in g) { G.markers = g.markers || []; Bus.emit('markers'); }
    if ('excl' in g) { G.exclusions = g.excl || []; Coverage.setExclusions(G.exclusions); }
    if ('path' in g) { G.path = g.path; G.pathLen = g.path ? Geo.polylineLength(g.path) : 0; }
    if ('passes' in g) G.passes = g.passes || [];
    Auto.remoteRun = g.autoRun; Bus.emit('gsync');
  },
  /* instala o encaminhamento: no espelho, as ações vão para a principal */
  install() {
    for (const n of G_FWD) { const f = G[n].bind(G); G['_' + n] = f; G[n] = (...a) => Sync.mirror ? Sync.ui(n, a) : f(...a); }
    for (const n of A_FWD) { const f = Auto[n].bind(Auto); Auto['_' + n] = f; Auto[n] = (...a) => Sync.mirror ? Sync.ui('auto.' + n, a) : f(...a); }
    setInterval(() => { if (!this.mirror && (S.source === 'bridge' ? Link.connected : true)) this.pubG(); }, 250);
    // no espelho, ajustes de orientação vão para a principal (a principal devolve no próximo estado)
    document.addEventListener('change', e => { const k = e.target && e.target.dataset && e.target.dataset.s; if (k && this.mirror && GUIDE_KEYS.includes(k)) this.ui('set', [k, S[k]]); }, true);
    window.addEventListener('storage', e => { if (e.key === 'anp2_settings' && S.source === 'sim') { const n = Store.get('settings', {}); GUIDE_KEYS.forEach(k => { if (k in n) S[k] = n[k]; }); } });
  }
};
