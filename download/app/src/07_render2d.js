/* =====================================================================
   Mapa 2D — tema cabine (cores) ou monocromático; a informação também vem por padrão e traço
   ===================================================================== */
const INK_MONO = { bg: '#090909', field: '#161616', mid: '#292929', light: '#A5A5A5', white: '#FFFFFF', dim: '#4a4a4a', grid: 'rgba(255,255,255,0.035)',
  head: 'rgba(165,165,165,0.16)', inner: 'rgba(165,165,165,0.6)', border: 'rgba(255,255,255,0.85)', lines: 'rgba(165,165,165,0.28)', path2: 'rgba(255,255,255,0.7)', track: 'rgba(255,255,255,0.14)', badge: 'rgba(9,9,9,0.9)', drawbar: 'rgba(255,255,255,0.4)',
  cur: '#FFFFFF', curOut: '#090909', next: '#A5A5A5', veh: '#FFFFFF', vehCab: '#090909', other: '#A5A5A5', secOn: '#FFFFFF', badgeInk: '#FFFFFF', shadow: 'rgba(0,0,0,0.5)' };
/* paleta "cabine": as cores dos monitores de cabine (mapa claro, cobertura verde, linha azul) */
const INK_CAB = { bg: '#c9cfb8', field: '#f3f3ec', mid: '#d9d5c3', light: '#5d6470', white: '#1b1b1b', dim: '#9a9a90', grid: 'rgba(0,0,0,0.06)',
  head: 'rgba(60,70,40,0.18)', inner: 'rgba(40,40,40,0.5)', border: '#2b2b2b', lines: 'rgba(30,70,150,0.35)', path2: 'rgba(230,120,0,0.9)', track: 'rgba(0,0,0,0.18)', badge: '#ffffff', drawbar: 'rgba(0,0,0,0.5)',
  cur: '#1f5fbf', curOut: '#ffffff', next: '#e07b00', veh: '#3b7d23', vehCab: '#f4f4ea', other: '#7a5c2e', secOn: '#2f9e2a', badgeInk: '#1b1b1b', shadow: 'rgba(0,0,0,0.25)' };
const INK = Object.assign({}, INK_CAB);
function applyInk() { Object.assign(INK, (S.appTheme || 'cabine') === 'mono' ? INK_MONO : INK_CAB); if (typeof Coverage !== 'undefined' && Coverage.repaint) Coverage.repaint(); }
const Map2D = {
  last: null, patterns: {},
  pattern(ctx, kind) {
    if (this.patterns[kind]) return this.patterns[kind];
    const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d');
    if (kind === 'excl') { x.fillStyle = INK.mid; x.fillRect(0, 0, 12, 12); x.strokeStyle = INK.light; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 12); x.lineTo(12, 0); x.moveTo(0, 0); x.lineTo(12, 12); x.stroke(); }
    if (kind === 'head') { x.strokeStyle = INK.head; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 12); x.lineTo(12, 0); x.stroke(); }
    return (this.patterns[kind] = ctx.createPattern(c, 'repeat'));
  },
  fit(poly, W, H, pad = 18) { const bb = Geo.bbox(poly); return { cx: (bb[0] + bb[2]) / 2, cz: (bb[1] + bb[3]) / 2, scale: Math.max(0.01, Math.min((W - pad * 2) / (bb[2] - bb[0] || 1), (H - pad * 2) / (bb[3] - bb[1] || 1))), rot: 0, ay: 0.5 }; },
  toWorld(view, sx, sy) { const x = (sx - view.W / 2) / view.scale, y = (sy - view.H * (view.ay || 0.5)) / view.scale, c = Math.cos(-(view.rot || 0)), s = Math.sin(-(view.rot || 0)); return [view.cx + x * c - y * s, view.cz + x * s + y * c]; },
  path(ctx, pts, close) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (close) ctx.closePath(); },
  draw(ctx, W, H, view, o = {}) {
    view.W = W; view.H = H; if (!o.mini) this.last = view;
    const sc = view.scale, px = 1 / sc;
    ctx.save(); ctx.fillStyle = INK.bg; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H * (view.ay || 0.5)); ctx.rotate(view.rot || 0); ctx.scale(sc, sc); ctx.translate(-view.cx, -view.cz);
    if (!o.mini) { const g = sc > 3 ? 10 : 50, R = Math.max(W, H) / sc; ctx.strokeStyle = INK.grid; ctx.lineWidth = px; ctx.beginPath(); for (let x = Math.floor((view.cx - R) / g) * g; x < view.cx + R; x += g) { ctx.moveTo(x, view.cz - R); ctx.lineTo(x, view.cz + R); } for (let z = Math.floor((view.cz - R) / g) * g; z < view.cz + R; z += g) { ctx.moveTo(view.cx - R, z); ctx.lineTo(view.cx + R, z); } ctx.stroke(); }
    const f = o.poly || T.field.poly;
    if (f) {
      this.path(ctx, f, true); ctx.fillStyle = INK.field; ctx.fill();
      if (!o.plan && G.inner && (S.headlandPasses > 0 || S.safety > 0)) {
        ctx.save(); this.path(ctx, f, true); ctx.clip(); ctx.fillStyle = this.pattern(ctx, 'head'); ctx.save(); ctx.scale(px * 2, px * 2); ctx.fillRect(-1e5, -1e5, 2e5, 2e5); ctx.restore();
        this.path(ctx, G.inner, true); ctx.fillStyle = INK.field; ctx.fill(); ctx.restore();
        this.path(ctx, G.inner, true); ctx.setLineDash([6 * px, 5 * px]); ctx.strokeStyle = INK.inner; ctx.lineWidth = 1.2 * px; ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if (!o.plan && Coverage.canvas) { Coverage.flush(); ctx.imageSmoothingEnabled = false; ctx.drawImage(Coverage.canvas, Coverage.ox, Coverage.oz, Coverage.w * Coverage.cell, Coverage.h * Coverage.cell); }
    if (!o.plan) for (const z of G.exclusions) { this.path(ctx, z.poly, true); ctx.save(); ctx.clip(); ctx.fillStyle = this.pattern(ctx, 'excl'); ctx.save(); ctx.scale(px * 2, px * 2); ctx.fillRect(-1e5, -1e5, 2e5, 2e5); ctx.restore(); ctx.restore(); this.path(ctx, z.poly, true); ctx.strokeStyle = INK.white; ctx.lineWidth = 1.5 * px; ctx.setLineDash([3 * px, 3 * px]); ctx.stroke(); ctx.setLineDash([]); }
    if (o.drawPoly && o.drawPoly.length) { this.path(ctx, o.drawPoly, false); ctx.strokeStyle = INK.white; ctx.lineWidth = 2 * px; ctx.stroke(); o.drawPoly.forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 4 * px, 0, TAU); ctx.fillStyle = INK.white; ctx.fill(); }); }
    if (f) { this.path(ctx, f, true); ctx.strokeStyle = INK.border; ctx.lineWidth = 1.6 * px; ctx.stroke(); }
    if (o.plan) o.plan(ctx, px);
    // linhas guia
    if (G.pattern && f && !o.noLines && !o.plan) {
      const kc = G.lineK, sp = G.spacing(), nL = o.mini ? 0 : Math.min(30, Math.ceil(Math.max(W, H) / sc / sp / 2) + 1);
      for (let k = kc - nL; k <= kc + nL; k++) {
        const g = G.lineGeom(k); if (!g) continue; this.path(ctx, g.pts, g.closed);
        if (k === kc) { ctx.strokeStyle = INK.curOut; ctx.lineWidth = 5 * px; ctx.stroke(); ctx.strokeStyle = INK.cur; ctx.lineWidth = 2.4 * px; ctx.stroke(); }
        else { ctx.strokeStyle = INK.lines; ctx.lineWidth = 1 * px; ctx.stroke(); }
      }
      const nk = G.state === 'turn' || G.state === 'await' ? G.nextK : kc + (G.pilot ? G.prog : S.workSide), ng = G.lineGeom(nk);
      if (ng && !o.mini) {
        this.path(ctx, ng.pts, ng.closed); ctx.setLineDash([10 * px, 7 * px]); ctx.strokeStyle = INK.next; ctx.lineWidth = 2 * px; ctx.stroke(); ctx.setLineDash([]);
        const mid = Geo.pointAtS(ng.pts, ng.len / 2); ctx.save(); ctx.translate(mid[0], mid[1]); ctx.rotate(-(view.rot || 0)); ctx.scale(px, px); ctx.fillStyle = INK.next; ctx.font = '600 10.5px system-ui'; ctx.textAlign = 'center'; ctx.fillText('PRÓXIMA PASSADA', 0, -7); ctx.restore();
      }
      const p = G.pattern;
      if (p.a) { this.badge(ctx, p.a, 'A', px, view.rot); this.badge(ctx, Geo.add(p.a, Geo.mul(p.u, 40)), 'B', px, view.rot); }
      if (p.type === 'pivot') this.badge(ctx, p.c, '◎', px, view.rot);
    }
    if (G.aPending) this.badge(ctx, G.aPending, 'A', px, view.rot, true);
    if (G.path && G.pilot && !o.mini && !o.plan) { this.path(ctx, G.path, false); ctx.strokeStyle = G.state === 'contour' ? INK.path2 : INK.light; ctx.lineWidth = 1.6 * px; ctx.setLineDash([4 * px, 4 * px]); ctx.stroke(); ctx.setLineDash([]); }
    if (G.recording && G.recording.length > 1) { this.path(ctx, G.recording, false); ctx.strokeStyle = INK.white; ctx.lineWidth = 2.5 * px; ctx.setLineDash([2 * px, 3 * px]); ctx.stroke(); ctx.setLineDash([]); }
    if (G.curveRec && G.curveRec.length > 1) { this.path(ctx, G.curveRec, false); ctx.strokeStyle = INK.white; ctx.lineWidth = 2.5 * px; ctx.stroke(); }
    if (!o.mini && !o.replay && !o.plan) { const tr = G.track.slice(-400); if (tr.length > 1) { ctx.beginPath(); tr.forEach((p, i) => i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)); ctx.strokeStyle = INK.track; ctx.lineWidth = 1 * px; ctx.stroke(); } }
    if (!o.mini) G.reflex.forEach(r => { ctx.beginPath(); ctx.arc(r.p[0], r.p[1], 5 * px, 0, TAU); ctx.strokeStyle = INK.light; ctx.lineWidth = 1.5 * px; ctx.stroke(); });
    G.markers.forEach(m => this.badge(ctx, [m.x, m.z], MARKER_TYPES[m.type].icon, px * (o.mini ? 0.7 : 1), view.rot, m.type === 'obstacle'));
    if (o.fleet) (o.fleet === true ? T.others : o.fleet).forEach(m => { this.machine(ctx, m.x, m.z, m.h || 0, px, INK.other, 0.9); if (!o.mini && m.operator) { ctx.save(); ctx.translate(m.x, m.z); ctx.rotate(-(view.rot || 0)); ctx.scale(px, px); ctx.fillStyle = INK.light; ctx.font = '600 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(m.operator, 0, 22); ctx.restore(); } });
    if (o.replay) o.replay(ctx, px);
    else if (!o.noVehicle && T.vehicle) {
      if (G.carrot && !o.mini) { ctx.beginPath(); ctx.arc(G.carrot[0], G.carrot[1], 3 * px, 0, TAU); ctx.fillStyle = INK.light; ctx.fill(); }
      this.implement(ctx, px); this.machine(ctx, T.vehicle.x, T.vehicle.z, T.vehicle.h, px, INK.veh, o.mini ? 0.9 : 1.15);
    }
    ctx.restore();
  },
  badge(ctx, p, label, px, rot, strong) {
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-(rot || 0)); ctx.scale(px, px);
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fillStyle = strong ? INK.badgeInk : INK.badge; ctx.fill(); ctx.strokeStyle = INK.badgeInk; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = strong ? INK.badge : INK.badgeInk; ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 0.5); ctx.restore();
  },
  machine(ctx, x, z, h, px, color, s = 1) {
    ctx.save(); ctx.translate(x, z); ctx.rotate(-h); const L = Math.max(5.2, 14 * px) * s, Wd = L * 0.5;
    ctx.fillStyle = INK.shadow; ctx.fillRect(-Wd / 2 + 0.3, -L * 0.35 + 0.3, Wd, L);
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, L * 0.72); ctx.lineTo(Wd / 2, L * 0.2); ctx.lineTo(Wd / 2, -L * 0.35); ctx.lineTo(-Wd / 2, -L * 0.35); ctx.lineTo(-Wd / 2, L * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK.vehCab; ctx.fillRect(-Wd * 0.3, -L * 0.15, Wd * 0.6, L * 0.28); ctx.restore();
  },
  implement(ctx, px) {
    const im = T.impl; if (!im.width) return; const g = G.sectionGeom(), v = T.vehicle;
    g.secs.forEach((s, i) => { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); const on = im.sectionsOn[i]; ctx.strokeStyle = on ? INK.secOn : (im.lowered ? INK.light : INK.dim); ctx.lineWidth = Math.max(0.8, (on ? 4.5 : 3) * px); if (!on && im.lowered) ctx.setLineDash([2 * px, 2 * px]); ctx.stroke(); ctx.setLineDash([]); });
    if (im.hitch > 0) { ctx.beginPath(); ctx.moveTo(v.x, v.z); ctx.lineTo(g.c[0], g.c[1]); ctx.strokeStyle = INK.drawbar; ctx.lineWidth = Math.max(0.3, 1.5 * px); ctx.stroke(); }
  }
};
