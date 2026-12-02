/* =====================================================================
   Planejamento inteligente de talhões — testa ângulos de trabalho numa
   grade de 1 m e calcula passadas, manobras, distância, tempo, área útil,
   sobreposição, combustível, insumos e reabastecimento. Tudo é ESTIMATIVA
   do app a partir da geometria, da largura do jogo e das taxas informadas.
   ===================================================================== */
const STRATEGIES = {
  minTime: { name: 'Menor tempo de operação', key: 'timeH', dir: 1 }, minFuel: { name: 'Menor consumo de combustível', key: 'fuelL', dir: 1 },
  minTurns: { name: 'Menor quantidade de manobras', key: 'turns', dir: 1 }, maxArea: { name: 'Maior aproveitamento da área', key: 'usePct', dir: -1 },
  minOverlap: { name: 'Menor sobreposição', key: 'overlapPct', dir: 1 }, contour: { name: 'Trabalho em curvas de contorno', key: null }
};
const Planner = {
  result: null,
  params() {
    const im = T.impl, v = T.vehicle, w = G.width(), sp = G.spacing(), work = (im.speed || 10) * G.mode().speedF, turn = Math.min(S.turnSpeed || 7, work);
    const rate = v && v.fuelUsage > 3 && im.lowered ? v.fuelUsage : (v && v.power ? v.power * 0.735 * 0.22 * 0.55 : 25);
    return { w, sp, work, turn, R: S.turnRadius || im.radius || 7, fuelRate: rate, fuelMeasured: !!(v && v.fuelUsage > 3 && im.lowered) };
  },
  /* simula as linhas de um padrão numa grade de 1 m */
  simulate(lines, prm, inner, field, ringLen) {
    const bb = Geo.bbox(field), cs = 1, W = Math.ceil(bb[2] - bb[0]) + 2, H = Math.ceil(bb[3] - bb[1]) + 2, cnt = new Uint8Array(W * H), lastL = new Uint16Array(W * H), inF = new Uint8Array(W * H); let fieldCells = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = [bb[0] + i + .5, bb[1] + j + .5]; if (Geo.inside(p, field) && !Coverage.isExcluded(p[0], p[1])) { inF[j * W + i] = 1; fieldCells++; } }
    // cabeceiras: faixa entre contorno e área útil conta como coberta
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (inF[k] && S.headlandPasses > 0 && !Geo.inside([bb[0] + i + .5, bb[1] + j + .5], inner)) cnt[k] = 1; }
    let workDist = 0;
    lines.forEach((pts, li) => {
      workDist += Geo.polylineLength(pts);
      for (let s = 0; s < pts.length - 1; s++) {
        const a = pts[s], b = pts[s + 1], L = Geo.dist(a, b), t = Geo.sub(b, a), u = [t[0] / (L || 1), t[1] / (L || 1)], n = [u[1], -u[0]], hw = prm.w / 2;
        const q = [Geo.add(a, Geo.mul(n, hw)), Geo.add(b, Geo.mul(n, hw)), Geo.sub(b, Geo.mul(n, hw)), Geo.sub(a, Geo.mul(n, hw))], qb = Geo.bbox(q);
        for (let j = Math.max(0, Math.floor(qb[1] - bb[1])); j <= Math.min(H - 1, Math.ceil(qb[3] - bb[1])); j++) for (let i = Math.max(0, Math.floor(qb[0] - bb[0])); i <= Math.min(W - 1, Math.ceil(qb[2] - bb[0])); i++) {
          const k = j * W + i; if (!inF[k] || lastL[k] === li + 1) continue; if (Geo.inside([bb[0] + i + .5, bb[1] + j + .5], q)) { cnt[k] = Math.min(254, cnt[k] + 1); lastL[k] = li + 1; }
        }
      }
    });
    let cov = 0, ov = 0; for (let k = 0; k < cnt.length; k++) if (inF[k] && cnt[k]) { cov++; if (cnt[k] > 1) ov++; }
    const turns = Math.max(0, lines.length - 1), turnDist = turns * (Math.PI * Math.max(prm.R, prm.sp / 2) + 2 * prm.R);
    const timeH = (workDist + ringLen) / 1000 / prm.work + turnDist / 1000 / prm.turn;
    const fuelL = ((workDist + ringLen) / 1000 / prm.work) * prm.fuelRate + (turnDist / 1000 / prm.turn) * prm.fuelRate * 0.6;
    return { lines: lines.length, turns, workDist, turnDist, totalKm: (workDist + turnDist + ringLen) / 1000, timeH, fuelL, fieldHa: fieldCells / 1e4, coveredHa: cov / 1e4, usePct: fieldCells ? cov / fieldCells * 100 : 0, overlapPct: cov ? ov / cov * 100 : 0, missedHa: (fieldCells - cov) / 1e4 };
  },
  linesFor(deg, prm, inner, field) {
    const h = headingFromCompass(deg), u = Geo.dir(h), n = Geo.left(h), c = Geo.centroid(field); let lo = 1e9, hi = -1e9;
    for (const p of inner) { const l = Geo.dot(Geo.sub(p, c), n); lo = Math.min(lo, l); hi = Math.max(hi, l); }
    const out = []; for (let off = lo + prm.sp / 2; off <= hi; off += prm.sp) { const o = Geo.add(c, Geo.mul(n, off)), seg = Geo.lineSegment(o, u, inner); if (seg && seg[1] - seg[0] > 2) out.push([Geo.add(o, Geo.mul(u, seg[0])), Geo.add(o, Geo.mul(u, seg[1]))]); }
    return { lines: out, origin: Geo.add(c, Geo.mul(n, lo + prm.sp / 2)), h };
  },
  contourLines(prm, inner, field) {
    const e = Geo.longestEdge(field), i = field.findIndex(p => p === e[0]); const chain = [field[(i - 1 + field.length) % field.length], field[i], field[(i + 1) % field.length], field[(i + 2) % field.length]];
    let base = Geo.extendPolyline(chain, 400); if (Geo.signedDist(Geo.centroid(field), base).d < 0) base = base.slice().reverse();
    base = Geo.offsetPolyline(base, G.headWidth() + prm.sp / 2); const out = [];
    for (let k = 0; k < 400; k++) { const g = Geo.clipPolyline(Geo.offsetPolyline(base, k * prm.sp), inner, false); if (!g) { if (k > 3) break; else continue; } out.push(g.pts); }
    return { lines: out, base };
  },
  analyze() {
    const field = T.field.poly; if (!field || field.length < 3 || !G.inner) return null;
    const prm = this.params(), inner = G.inner, ringLen = G.rings.reduce((a, r) => a + Geo.perimeter(r), 0), cand = [];
    const evalDeg = d => { const L = this.linesFor(d, prm, inner, field), m = this.simulate(L.lines, prm, inner, field, ringLen); return Object.assign(m, { deg: d, h: L.h, origin: L.origin, plan: L.lines }); };
    for (let d = 0; d < 180; d += 10) cand.push(evalDeg(d));
    const best = {};
    for (const [k, s] of Object.entries(STRATEGIES)) {
      if (!s.key) continue; let b = cand.reduce((a, c) => (c[s.key] - a[s.key]) * s.dir < 0 ? c : a);
      for (const dd of [-6, -3, 3, 6]) { const d = ((b.deg + dd) % 180 + 180) % 180, c = cand.find(x => x.deg === d) || evalDeg(d); if (!cand.includes(c)) cand.push(c); if ((c[s.key] - b[s.key]) * s.dir < 0) b = c; }
      best[k] = Object.assign({ strategy: k }, b);
    }
    const C = this.contourLines(prm, inner, field); best.contour = Object.assign({ strategy: 'contour', deg: null, base: C.base, plan: C.lines }, this.simulate(C.lines, prm, inner, field, ringLen));
    // insumos e reabastecimento
    const inputs = (T.impl.fillUnits || []).filter(f => f.cap > 0 && !/DIESEL|DEF|AIR/.test(f.type)).map(f => { const rate = f.usePerHa || (S.rates || {})[f.type] || null; return { type: f.type, title: f.title || f.type, cap: f.cap, level: f.level, rate, fromGame: !!f.usePerHa }; });
    for (const b of Object.values(best)) {
      b.inputs = inputs.map(i => { if (!i.rate) return Object.assign({}, i, { need: null }); const need = i.rate * b.coveredHa; return Object.assign({}, i, { need, refills: Math.max(0, Math.ceil((need - i.level) / i.cap)) }); });
      const v = T.vehicle; b.fuelRefill = v && v.fuelCap && v.fuel != null ? b.fuelL > v.fuel * v.fuelCap : null;
    }
    this.result = { prm, best, cand, at: Date.now() }; Bus.emit('plan'); return this.result;
  },
  apply(b) {
    if (b.strategy === 'contour') { G.setPattern({ type: 'curve', base: b.base, contour: true }, 'Contorno do talhão (planejado)'); }
    else G.setAB(b.origin, b.h, `Plano ${b.deg}° — ${STRATEGIES[b.strategy] ? STRATEGIES[b.strategy].name : ''}`, 'angle');
    toast('Plano aplicado ao GPS', 'info');
  },
  /* rota em serpentina para a simulação visual */
  route(b) {
    const out = []; b.plan.forEach((pts, i) => { const p = i % 2 ? pts.slice().reverse() : pts; out.push(...p); }); return out;
  }
};
