/* =====================================================================
   Visão 3D ao vivo — motor de projeção próprio (sem dependências)
   Mundo: x, y (altura), z — mesmo plano do FS25.
   ===================================================================== */
const K3_MONO = { bg: '#090909', n1: '#050505', n2: '#080808', s1: '#101010', s2: '#161616', s3: '#090909', ground: '#0d0d0d', grid: 'rgba(255,255,255,0.035)', field: '#1b1b1b', nfield: '#121212', border: 'rgba(255,255,255,0.75)', inner: 'rgba(165,165,165,0.55)', ov: 'rgba(235,235,235,0.75)', cov: 'rgba(125,125,125,0.62)', cur: '#FFFFFF', lines: 'rgba(165,165,165,0.3)', next: 'rgba(165,165,165,0.9)', path: 'rgba(165,165,165,0.95)', track: 'rgba(255,255,255,0.25)', excl: 'rgba(41,41,41,0.85)', other: '#6a6a6a', veh: '#e6e6e6' };
const K3_CAB = { bg: '#9dbbe0', n1: '#0b1630', n2: '#121a26', s1: '#6f9fd8', s2: '#c4d8ef', s3: '#e8eef4', ground: '#7f9a52', grid: 'rgba(0,0,0,0.05)', field: '#aab6cc', nfield: '#3a4150', border: '#ffffff', inner: 'rgba(255,255,255,0.7)', ov: 'rgba(214,48,39,0.8)', cov: 'rgba(58,166,53,0.85)', cur: '#ffffff', lines: 'rgba(255,255,255,0.55)', next: '#e07b00', path: '#e07b00', track: 'rgba(40,40,40,0.35)', excl: 'rgba(120,120,120,0.85)', other: '#7a5c2e', veh: '#3b7d23' };
const View3D = {
  yaw: 0.6, pitch: 0.55, dist: 55, tYaw: 0.6, tPitch: 0.55, tDist: 55, cinematic: false, follow: true,
  opts: { usefulOnly: false, obstacles: true, borders: true, headland: true },
  cam: null, W: 0, H: 0, f: 1, tgt: [0, 0, 0],
  setup(W, H, dt) {
    const v = T.vehicle;
    if (this.cinematic) { this.tYaw += dt * 0.12; this.tPitch = 0.38 + Math.sin(now() * 0.15) * 0.12; this.tDist = 48 + Math.sin(now() * 0.09) * 18; }
    const k = 1 - Math.pow(0.02, dt);
    this.yaw = lerp(this.yaw, this.tYaw, k); this.pitch = lerp(this.pitch, this.tPitch, k); this.dist = lerp(this.dist, this.tDist, k);
    const ty = [v.x, 0, v.z]; this.tgt = this.tgt ? this.tgt.map((a, i) => lerp(a, ty[i], Math.min(1, k * 3))) : ty;
    const yaw = this.yaw + (this.follow ? v.h + Math.PI : 0);
    const cp = Math.cos(this.pitch), pos = [this.tgt[0] + this.dist * cp * Math.sin(yaw), this.dist * Math.sin(this.pitch) + 1.5, this.tgt[2] + this.dist * cp * Math.cos(yaw)];
    const fw = norm3(sub3(this.tgt, pos)), right = norm3(cross3(fw, [0, 1, 0])), up = cross3(right, fw);
    this.cam = { pos, fw, right, up }; this.W = W; this.H = H; this.f = H * 0.9;
  },
  toCam(p) { const d = sub3(p, this.cam.pos); return [dot3(d, this.cam.right), dot3(d, this.cam.up), dot3(d, this.cam.fw)]; },
  proj(c) { return [this.W / 2 + this.f * c[0] / c[2], this.H / 2 - this.f * c[1] / c[2]]; },
  /* polígono no chão (y) com recorte no plano near */
  poly(ctx, pts2, y, fill, stroke, lw = 1) {
    const cs = pts2.map(p => this.toCam([p[0], y, p[1]])), out = [], near = 0.5;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i], b = cs[(i + 1) % cs.length];
      if (a[2] >= near) out.push(a);
      if ((a[2] >= near) !== (b[2] >= near)) { const t = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), near]); }
    }
    if (out.length < 3) return;
    ctx.beginPath(); out.forEach((c, i) => { const p = this.proj(c); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  },
  line(ctx, pts2, y, stroke, lw = 1.5, dash) {
    ctx.beginPath(); let pen = false;
    for (let i = 0; i < pts2.length - 1; i++) {
      let a = this.toCam([pts2[i][0], y, pts2[i][1]]), b = this.toCam([pts2[i + 1][0], y, pts2[i + 1][1]]);
      if (a[2] < 0.5 && b[2] < 0.5) { pen = false; continue; }
      if (a[2] < 0.5) { const t = (0.5 - a[2]) / (b[2] - a[2]); a = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), 0.5]; pen = false; }
      if (b[2] < 0.5) { const t = (0.5 - a[2]) / (b[2] - a[2]); b = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), 0.5]; }
      const pa = this.proj(a), pb = this.proj(b); if (!pen) ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); pen = b[2] > 0.5;
    }
    ctx.setLineDash(dash || []); ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); ctx.setLineDash([]);
  },
  /* caixa orientada → faces para ordenação */
  box(faces, c, h, sx, sy, sz, y0, color) {
    const d = Geo.dir(h), l = Geo.left(h), P = (a, b, yy) => [c[0] + l[0] * a + d[0] * b, yy, c[1] + l[1] * a + d[1] * b];
    const v = [P(-sx, -sz, y0), P(sx, -sz, y0), P(sx, sz, y0), P(-sx, sz, y0), P(-sx, -sz, y0 + sy), P(sx, -sz, y0 + sy), P(sx, sz, y0 + sy), P(-sx, sz, y0 + sy)];
    const F = [[4, 5, 6, 7, 1.0], [0, 1, 5, 4, 0.55], [2, 3, 7, 6, 0.75], [1, 2, 6, 5, 0.65], [3, 0, 4, 7, 0.85]];
    for (const f of F) {
      const pts = f.slice(0, 4).map(i => v[i]), cen = pts.reduce((a, p) => add3(a, p), [0, 0, 0]).map(x => x / 4);
      const bc = [c[0], y0 + sy / 2, c[1]], n = sub3(cen, bc); if (dot3(n, sub3(this.cam.pos, cen)) < 0) continue;
      const cs = pts.map(p => this.toCam(p)); if (cs.some(c => c[2] < 0.5)) continue;
      faces.push({ z: this.toCam(cen)[2], pts: cs.map(c => this.proj(c)), color, shade: f[4] });
    }
  },
  draw(ctx, W, H, dt) {
    const K = (S.appTheme || 'cabine') === 'mono' ? K3_MONO : K3_CAB;
    const v = T.vehicle, im = T.impl, night = S.night; if (!v) { ctx.fillStyle = K.bg; ctx.fillRect(0, 0, W, H); return; } this.setup(W, H, dt);
    // céu
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, night ? K.n1 : K.s1); sky.addColorStop(0.55, night ? K.n2 : K.s2); sky.addColorStop(1, night ? K.n2 : K.s3);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // chão + grade
    if (!v) return; const R = 900, c0 = [v.x, v.z];
    if (!this.opts.usefulOnly) {
      this.poly(ctx, [[c0[0] - R, c0[1] - R], [c0[0] + R, c0[1] - R], [c0[0] + R, c0[1] + R], [c0[0] - R, c0[1] + R]], 0, night ? K.n2 : K.ground);
      const g = 20, gl = []; for (let i = -12; i <= 12; i++) { const x = Math.round(c0[0] / g) * g + i * g, z = Math.round(c0[1] / g) * g + i * g; gl.push([[x, c0[1] - 240], [x, c0[1] + 240]], [[c0[0] - 240, z], [c0[0] + 240, z]]); }
      gl.forEach(l => this.line(ctx, l, 0, K.grid, 1));
    }
    const f = T.field.poly;
    if (f) {
      this.poly(ctx, f, 0, night ? K.nfield : K.field, this.opts.borders ? K.border : null, 1.6);
      if (this.opts.headland && G.inner && S.headlandPasses > 0) this.poly(ctx, G.inner, 0.02, null, K.inner, 1.2);
    }
    // cobertura (faixas)
    const segs = Coverage.segments;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i]; if (Math.abs(s.q[0][0] - v.x) > 320 || Math.abs(s.q[0][1] - v.z) > 320) continue;
      this.poly(ctx, s.q, 0.03, s.ov && S.showOverlap ? K.ov : K.cov);
    }
    // linhas guia
    if (G.pattern && f) {
      for (let k = G.lineK - 6; k <= G.lineK + 6; k++) {
        const g = G.lineGeom(k); if (!g) continue;
        this.line(ctx, g.closed ? g.pts.concat([g.pts[0]]) : g.pts, 0.05, k === G.lineK ? K.cur : K.lines, k === G.lineK ? 2.6 : 1);
      }
      const nk = (G.state === 'turn' || G.state === 'await') ? G.nextK : G.lineK + (G.pilot ? G.prog : S.workSide), ng = G.lineGeom(nk);
      if (ng) this.line(ctx, ng.pts, 0.06, K.next, 2, [10, 8]);
    }
    if (G.path && G.pilot) this.line(ctx, G.path, 0.08, K.path, 2.2, [6, 5]);
    // caminho percorrido
    const tr = G.track.slice(-300).map(p => [p.x, p.z]); if (tr.length > 1) this.line(ctx, tr, 0.07, K.track, 1.2);
    // caminho futuro (ponto alvo)
    if (G.carrot) this.line(ctx, [[v.x, v.z], G.carrot], 0.1, K.track, 1.5, [3, 3]);
    // objetos com profundidade
    const faces = [];
    if (this.opts.obstacles) G.markers.forEach(m => { this.box(faces, [m.x, m.z], 0, 0.35, m.type === 'obstacle' ? 3.2 : 2.2, 0.35, 0, m.type === 'obstacle' ? '#ffffff' : '#a5a5a5'); });
    G.exclusions.forEach(z => this.poly(ctx, z.poly, 0.04, K.excl, K.border, 1.2));
    T.others.forEach(o => { if (Geo.dist([o.x, o.z], c0) < 400) this.vehicleBoxes(faces, o.x, o.z, o.h || 0, K.other); });
    this.vehicleBoxes(faces, v.x, v.z, v.h, K.veh);
    if (im.width) {
      const g = G.sectionGeom(), w = im.width / 2;
      this.box(faces, g.c, im.h, w, 0.5, 0.7, im.lowered ? 0.05 : 0.6, im.lowered ? '#bdbdbd' : '#5a5a5a');
      if (im.hitch > 0) { const hp = Geo.sub([v.x, v.z], Geo.mul(Geo.dir(v.h), 1.2)), mid = Geo.mul(Geo.add(hp, g.c), 0.5); this.box(faces, mid, Geo.heading(g.c, hp), 0.12, 0.15, Geo.dist(hp, g.c) / 2, 0.6, '#333333'); }
      // faixa de cobertura projetada (largura do implemento)
      const l = Geo.left(im.h), d = Geo.dir(im.h);
      this.poly(ctx, [Geo.add(g.c, Geo.mul(l, w)), Geo.add(g.c, Geo.mul(l, -w)), Geo.add(Geo.add(g.c, Geo.mul(l, -w)), Geo.mul(d, -6)), Geo.add(Geo.add(g.c, Geo.mul(l, w)), Geo.mul(d, -6))], 0.04, im.lowered && im.on ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.04)');
    }
    // faróis à noite
    if (night) { const d = Geo.dir(v.h), l = Geo.left(v.h), p = [v.x + d[0] * 3, v.z + d[1] * 3]; this.poly(ctx, [p, Geo.add(Geo.add(p, Geo.mul(d, 45)), Geo.mul(l, 16)), Geo.add(Geo.add(p, Geo.mul(d, 45)), Geo.mul(l, -16))], 0.09, 'rgba(255,240,200,0.07)'); }
    faces.sort((a, b) => b.z - a.z);
    for (const fc of faces) {
      ctx.beginPath(); fc.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = shade(fc.color, fc.shade * (night ? 0.55 : 1)); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.6; ctx.stroke();
    }
  },
  vehicleBoxes(faces, x, z, h, color) {
    const d = Geo.dir(h), at = (b) => [x + d[0] * b, z + d[1] * b];
    this.box(faces, at(1.2), h, 0.75, 1.1, 1.6, 0.6, color);           // capô / chassi
    this.box(faces, at(-0.6), h, 0.95, 1.5, 0.9, 1.5, '#1c1c1c');      // cabine
    this.box(faces, at(-0.6), h, 1.0, 0.08, 1.0, 3.0, color);           // teto
    const l = Geo.left(h);
    [[1.05, -0.6, 0.85], [-1.05, -0.6, 0.85], [0.95, 2.1, 0.55], [-0.95, 2.1, 0.55]].forEach(([a, b, r]) => this.box(faces, [x + l[0] * a + d[0] * b, z + l[1] * a + d[1] * b], h, 0.28, r * 2, r, 0, '#111111'));
  }
};
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function shade(hex, k) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; }
