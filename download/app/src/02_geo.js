/* =====================================================================
   Geometria: polígonos, offsets, linhas A-B, curvas de manobra
   Convenção: plano (x,z) igual ao FS25. Rumo h: direção (sin h, cos h).
   Vetor "esquerda" do rumo h: (cos h, -sin h).
   ===================================================================== */
const Geo = {
  dir: h => [Math.sin(h), Math.cos(h)],
  left: h => [Math.cos(h), -Math.sin(h)],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  mul: (a, s) => [a[0] * s, a[1] * s],
  len: a => Math.hypot(a[0], a[1]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  heading: (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]),

  area(poly) { let s = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += (poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]); return s / 2; },
  bbox(poly) { let a = [1e9, 1e9, -1e9, -1e9]; for (const p of poly) { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); } return a; },
  inside(p, poly) {
    let c = false; const x = p[0], y = p[1];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi)) c = !c;
    }
    return c;
  },
  perimeter(poly) { let s = 0; for (let i = 0; i < poly.length; i++) s += this.dist(poly[i], poly[(i + 1) % poly.length]); return s; },

  /* distância de um ponto até a borda do polígono */
  distToPoly(p, poly) {
    let best = 1e9;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ab = this.sub(b, a);
      const tt = clamp(this.dot(this.sub(p, a), ab) / (this.dot(ab, ab) || 1), 0, 1);
      best = Math.min(best, this.dist(p, this.add(a, this.mul(ab, tt))));
    }
    return best;
  },

  /* Offset para dentro (d>0) por interseção de arestas deslocadas (miter). */
  offset(poly, d) {
    if (Math.abs(d) < 1e-6) return poly.map(p => p.slice());
    const n = poly.length, sgn = this.area(poly) > 0 ? 1 : -1, lines = [];
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n], e = this.sub(b, a), L = this.len(e) || 1;
      // normal para dentro: depende da orientação
      const nin = sgn > 0 ? [-e[1] / L, e[0] / L] : [e[1] / L, -e[0] / L];
      lines.push([this.add(a, this.mul(nin, d)), this.add(b, this.mul(nin, d))]);
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const l1 = lines[(i - 1 + n) % n], l2 = lines[i];
      const p = this.lineIntersect(l1[0], l1[1], l2[0], l2[1]);
      out.push(p && this.dist(p, l2[0]) < Math.abs(d) * 6 ? p : l2[0]);
    }
    return out;
  },
  lineIntersect(p1, p2, p3, p4) {
    const d = (p1[0] - p2[0]) * (p3[1] - p4[1]) - (p1[1] - p2[1]) * (p3[0] - p4[0]);
    if (Math.abs(d) < 1e-9) return null;
    const tt = ((p1[0] - p3[0]) * (p3[1] - p4[1]) - (p1[1] - p3[1]) * (p3[0] - p4[0])) / d;
    return [p1[0] + tt * (p2[0] - p1[0]), p1[1] + tt * (p2[1] - p1[1])];
  },

  /* Interseções de uma reta infinita (origem o, direção u) com o polígono → lista de t ordenada */
  lineHits(o, u, poly) {
    const ts = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], e = this.sub(b, a);
      const den = u[0] * e[1] - u[1] * e[0]; if (Math.abs(den) < 1e-12) continue;
      const w = this.sub(a, o);
      const tt = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * u[1] - w[1] * u[0]) / den;
      if (s >= 0 && s < 1) ts.push(tt);
    }
    return ts.sort((x, y) => x - y);
  },
  /* Segmento útil da linha dentro do polígono (o maior trecho) */
  lineSegment(o, u, poly) {
    const ts = this.lineHits(o, u, poly); let best = null;
    for (let i = 0; i + 1 < ts.length; i += 2) if (!best || ts[i + 1] - ts[i] > best[1] - best[0]) best = [ts[i], ts[i + 1]];
    return best;
  },

  /* Vértices reflexos = reentrâncias / promontórios */
  reflexVertices(poly, minDeg = 20) {
    const sgn = this.area(poly) > 0 ? 1 : -1, out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[(i - 1 + poly.length) % poly.length], b = poly[i], c = poly[(i + 1) % poly.length];
      const e1 = this.sub(b, a), e2 = this.sub(c, b), cr = e1[0] * e2[1] - e1[1] * e2[0];
      const ang = Math.abs(wrapPi(Math.atan2(e2[1], e2[0]) - Math.atan2(e1[1], e1[0]))) * 180 / Math.PI;
      if (cr * sgn < 0 && ang > minDeg) out.push({ i, p: b, ang });
    }
    return out;
  },
  longestEdge(poly) {
    let best = null, L = 0;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = this.dist(a, b); if (l > L) { L = l; best = [a, b]; } }
    return best;
  },
  /* Simplificação Douglas-Peucker (gravação de contorno) */
  simplify(pts, eps) {
    if (pts.length < 3) return pts.slice();
    const a = pts[0], b = pts[pts.length - 1]; let idx = 0, dmax = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const ab = this.sub(b, a), L = this.len(ab) || 1, d = Math.abs((pts[i][0] - a[0]) * ab[1] - (pts[i][1] - a[1]) * ab[0]) / L;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) { const l = this.simplify(pts.slice(0, idx + 1), eps), r = this.simplify(pts.slice(idx), eps); return l.slice(0, -1).concat(r); }
    return [a, b];
  },
  /* Curva de manobra (Bezier cúbica) entre fim da passada e início da próxima */
  turnPath(p0, h0, p1, h1, reach, n = 28) {
    const d0 = this.dir(h0), d1 = this.dir(h1);
    const c0 = this.add(p0, this.mul(d0, reach)), c1 = this.sub(p1, this.mul(d1, reach));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, m = 1 - s;
      pts.push([m * m * m * p0[0] + 3 * m * m * s * c0[0] + 3 * m * s * s * c1[0] + s * s * s * p1[0],
                m * m * m * p0[1] + 3 * m * m * s * c0[1] + 3 * m * s * s * c1[1] + s * s * s * p1[1]]);
    }
    return pts;
  },
  polylineLength(p) { let s = 0; for (let i = 1; i < p.length; i++) s += this.dist(p[i - 1], p[i]); return s; },
  /* Projeção num polilinha: retorna índice do segmento, s acumulado, ponto */
  projectPolyline(p, pts, from = 0) {
    let best = { d: 1e9, i: from, s: 0, q: pts[from] }, acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], ab = this.sub(b, a), L = this.len(ab) || 1e-9;
      if (i >= from) {
        const tt = clamp(this.dot(this.sub(p, a), ab) / (L * L), 0, 1), q = this.add(a, this.mul(ab, tt)), d = this.dist(p, q);
        if (d < best.d) best = { d, i, s: acc + tt * L, q };
      }
      acc += L;
    }
    return best;
  },
  pointAtS(pts, s) {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const L = this.dist(pts[i], pts[i + 1]);
      if (acc + L >= s) { const tt = (s - acc) / (L || 1); return [lerp(pts[i][0], pts[i + 1][0], tt), lerp(pts[i][1], pts[i + 1][1], tt)]; }
      acc += L;
    }
    return pts[pts.length - 1].slice();
  }
};

/* ---------- v2: polilinhas (curvas A+), círculos (plantio circular), recortes ---------- */
Object.assign(Geo, {
  tangentAt(pts, i) { const a = pts[Math.max(0, i)], b = pts[Math.min(pts.length - 1, i + 1)]; const d = this.sub(b, a), L = this.len(d) || 1; return [d[0] / L, d[1] / L]; },
  /* desloca uma polilinha aberta lateralmente (+ = à esquerda do sentido) */
  offsetPolyline(pts, d) {
    if (Math.abs(d) < 1e-6) return pts.map(p => p.slice());
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const t0 = this.tangentAt(pts, i - 1), t1 = this.tangentAt(pts, i), tx = t0[0] + t1[0], tz = t0[1] + t1[1], L = Math.hypot(tx, tz) || 1, t = [tx / L, tz / L];
      const n = [t[1], -t[0]], cosA = Math.max(0.35, this.dot(t, t1));
      out.push(this.add(pts[i], this.mul(n, d / cosA)));
    }
    // remove laços: descarta pontos que andam para trás em relação à base
    const clean = [out[0]];
    for (let i = 1; i < out.length; i++) { const tb = this.tangentAt(pts, i - 1), seg = this.sub(out[i], clean[clean.length - 1]); if (this.dot(seg, tb) > 0.05) clean.push(out[i]); }
    return clean;
  },
  /* estende os extremos de uma polilinha em linha reta */
  extendPolyline(pts, e) {
    const t0 = this.tangentAt(pts, 0), t1 = this.tangentAt(pts, pts.length - 2);
    return [this.sub(pts[0], this.mul(t0, e))].concat(pts, [this.add(pts[pts.length - 1], this.mul(t1, e))]);
  },
  /* maior trecho contínuo da polilinha dentro do polígono (amostrado a cada ~1 m) */
  clipPolyline(pts, poly, closed) {
    const dense = []; const src = closed ? pts.concat([pts[0]]) : pts;
    for (let i = 0; i < src.length - 1; i++) { const a = src[i], b = src[i + 1], L = this.dist(a, b), n = Math.max(1, Math.ceil(L)); for (let k = 0; k < n; k++) dense.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
    dense.push(src[src.length - 1].slice());
    const ins = dense.map(p => this.inside(p, poly));
    if (closed && ins.every(Boolean)) return { pts: dense, closed: true };
    let best = null, cur = [];
    const flush = () => { if (cur.length > 1 && (!best || this.polylineLength(cur) > this.polylineLength(best))) best = cur; cur = []; };
    // em laço fechado, começa num ponto fora para não partir um trecho
    let start = 0; if (closed) { start = ins.indexOf(false); if (start < 0) start = 0; }
    for (let k = 0; k < dense.length; k++) { const i = (start + k) % dense.length; if (ins[i]) cur.push(dense[i]); else flush(); }
    flush(); return best ? { pts: best, closed: false } : null;
  },
  circle(c, r, n = 160) { const out = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } return out; },
  centroid(poly) { let a = 0, x = 0, z = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const f = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; a += f; x += (poly[j][0] + poly[i][0]) * f; z += (poly[j][1] + poly[i][1]) * f; } a *= 0.5; return a ? [x / (6 * a), z / (6 * a)] : poly[0].slice(); },
  /* distância lateral com sinal até uma polilinha (+ = esquerda do sentido) */
  signedDist(p, pts) {
    const pr = this.projectPolyline(p, pts); const t = this.tangentAt(pts, pr.i), left = [t[1], -t[0]];
    return { d: this.dot(this.sub(p, pr.q), left), s: pr.s, i: pr.i, q: pr.q, t };
  }
});
