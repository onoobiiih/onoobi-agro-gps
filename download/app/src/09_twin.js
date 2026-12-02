/* =====================================================================
   Gêmeo digital — representação APROXIMADA (não é o modelo 3D do fabricante)
   sincronizada com a telemetria: rodas girando, direção, levante hidráulico,
   dobra, tampas, tubo de descarga, faróis, giroflex, articulação, inclinação
   e faixa trabalhada. Toque num componente para ver seus comandos.
   ===================================================================== */
const Twin = {
  yaw: 2.35, pitch: 0.38, dist: 12.5, tYaw: 2.35, tPitch: 0.38, tDist: 12.5, faces: [], sel: 'vehicle', t: 0, focus: null,
  cam: null, W: 0, H: 0,
  rot(p, rx, rz) { // inclinação do terreno (arfagem rx, rolagem rz)
    let [x, y, z] = p; const cx = Math.cos(rx), sx = Math.sin(rx); [y, z] = [y * cx - z * sx, y * sx + z * cx];
    const cz = Math.cos(rz), sz = Math.sin(rz); [x, y] = [x * cz - y * sz, x * sz + y * cz]; return [x, y, z];
  },
  setup(W, H, dt) {
    const k = 1 - Math.pow(0.02, dt); this.yaw = lerp(this.yaw, this.tYaw, k); this.pitch = lerp(this.pitch, this.tPitch, k); this.dist = lerp(this.dist, this.tDist, k);
    const tgt = [0, 1.2, this.focusZ || -1.5], cp = Math.cos(this.pitch);
    const pos = [tgt[0] + this.dist * cp * Math.sin(this.yaw), tgt[1] + this.dist * Math.sin(this.pitch), tgt[2] + this.dist * cp * Math.cos(this.yaw)];
    const fw = norm3(sub3(tgt, pos)), right = norm3(cross3(fw, [0, 1, 0])), up = cross3(right, fw);
    this.cam = { pos, fw, right, up }; this.W = W; this.H = H; this.f = Math.min(W, H) * 1.15;
  },
  P(p) { const d = sub3(p, this.cam.pos), c = [dot3(d, this.cam.right), dot3(d, this.cam.up), dot3(d, this.cam.fw)]; return c[2] < 0.3 ? null : { x: this.W / 2 + this.f * c[0] / c[2], y: this.H / 2 - this.f * c[1] / c[2], z: c[2] }; },
  /* caixa com rotação em Y (yaw), em Z sobre um pivô (dobra) e em X sobre pivô (tampa/levante) */
  box(c, s, o) {
    o = o || {}; const [hx, hy, hz] = s.map(v => v / 2), ry = o.ry || 0, cy = Math.cos(ry), sy = Math.sin(ry);
    const loc = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]];
    const vs = loc.map(([x, y, z]) => {
      let p = [x + c[0], y + c[1], z + c[2]];
      if (o.rz && o.pz) { const dx = p[0] - o.pz[0], dy = p[1] - o.pz[1], a = o.rz; p = [o.pz[0] + dx * Math.cos(a) - dy * Math.sin(a), o.pz[1] + dx * Math.sin(a) + dy * Math.cos(a), p[2]]; }
      if (o.rx && o.px) { const dy = p[1] - o.px[1], dz = p[2] - o.px[2], a = o.rx; p = [p[0], o.px[1] + dy * Math.cos(a) - dz * Math.sin(a), o.px[2] + dy * Math.sin(a) + dz * Math.cos(a)]; }
      if (o.base) { const dx = p[0] - o.base[0], dz = p[2] - o.base[2]; p = [o.base[0] + dx * cy + dz * sy, p[1], o.base[2] - dx * sy + dz * cy]; }
      return this.rot(p, this.rx, this.rz);
    });
    const F = [[4, 5, 6, 7, 1], [0, 1, 5, 4, .6], [2, 3, 7, 6, .78], [1, 2, 6, 5, .7], [3, 0, 4, 7, .86], [3, 2, 1, 0, .4]];
    const cen = vs.reduce((a, p) => add3(a, p), [0, 0, 0]).map(v => v / 8);
    for (const f of F) {
      const pts = f.slice(0, 4).map(i => vs[i]), fc = pts.reduce((a, p) => add3(a, p), [0, 0, 0]).map(v => v / 4);
      if (dot3(sub3(fc, cen), sub3(this.cam.pos, fc)) < 0) continue;
      const pr = pts.map(p => this.P(p)); if (pr.some(p => !p)) continue;
      this.faces.push({ z: pr.reduce((a, p) => a + p.z, 0) / 4, pts: pr, g: o.g != null ? o.g : 200, sh: f[4], comp: o.comp || 'vehicle', glow: o.glow, a: o.a });
    }
  },
  wheel(c, r, w, spin, steer, comp) { // prisma de 10 lados com raios visíveis
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = spin + i / n * TAU, b = spin + (i + 1) / n * TAU, mid = (a + b) / 2;
      this.box([c[0], c[1] + Math.sin(mid) * r * 0.93, c[2] + Math.cos(mid) * r * 0.93], [w, r * 0.62, r * 0.25], { ry: steer || 0, rx: -mid, px: [c[0], c[1] + Math.sin(mid) * r * 0.93, c[2] + Math.cos(mid) * r * 0.93], g: i % 5 === 0 ? 95 : 38, comp, base: c });
    }
    this.box(c, [w * 1.02, r * 0.9, r * 0.9], { g: 120, comp, ry: steer || 0, base: c });
  },
  ground(pts, g, a) { const pr = pts.map(p => this.P(this.rot(p, this.rx, this.rz))); if (pr.some(p => !p)) return; this.faces.push({ z: 1e6 - 1, pts: pr, g, sh: 1, comp: null, a: a || 1, flat: true }); },
  build() {
    const v = T.vehicle; this.faces = []; if (!v) return;
    this.rx = -(v.pitch || 0) * Math.PI / 180; this.rz = (v.roll || 0) * Math.PI / 180;
    const sel = this.sel, hi = id => id === sel, combine = /harvester|combine/i.test(v.category || ''), spin = -(v.wheelRot != null ? v.wheelRot : (this.t * (v.speed || 0) / 3.6 / 0.9)), steer = -(v.steer || 0) * 0.6;
    const blink = (Math.floor(this.t * 2.5) % 2) === 0, L = v.lights | 0, gv = hi('vehicle') ? 235 : 205;
    // chão e faixa trabalhada
    this.ground([[-14, 0, -24], [14, 0, -24], [14, 0, 10], [-14, 0, 10]], 22);
    if (combine) {
      this.wheel([1.35, 1.0, 2.0], 1.0, 0.7, spin, 0, 'vehicle'); this.wheel([-1.35, 1.0, 2.0], 1.0, 0.7, spin, 0, 'vehicle');
      this.wheel([1.1, 0.6, -2.2], 0.6, 0.45, spin, -steer, 'vehicle'); this.wheel([-1.1, 0.6, -2.2], 0.6, 0.45, spin, -steer, 'vehicle');
      this.box([0, 1.9, 0], [2.0, 1.8, 5.0], { g: gv }); this.box([0, 3.3, 2.0], [1.4, 1.1, 1.2], { g: 40 }); this.box([0, 3.35, -0.4], [1.9, 1.0, 2.2], { g: gv - 20 });
      const pp = v.pipe ? v.pipe.progress != null ? v.pipe.progress : (v.pipe.extended ? 1 : 0) : 0;
      this.box([1.0, 3.6, -0.4 - 2.4], [0.3, 0.3, 4.8], { g: hi('vehicle') ? 255 : 170, base: [1.0, 3.6, -0.4], ry: -pp * Math.PI / 2 - Math.PI * 0, comp: 'vehicle' });
      if (v.discharge) this.box([1.0 + 4.6 * pp, 2.6, -0.4 - 4.8 * (1 - pp)], [0.25, 1.8, 0.25], { g: 255, a: 0.6 });
    } else {
      this.wheel([1.05, 0.9, 0], 0.9, 0.55, spin, 0, 'vehicle'); this.wheel([-1.05, 0.9, 0], 0.9, 0.55, spin, 0, 'vehicle');
      this.wheel([0.95, 0.6, 2.6], 0.6, 0.4, spin, steer, 'vehicle'); this.wheel([-0.95, 0.6, 2.6], 0.6, 0.4, spin, steer, 'vehicle');
      this.box([0, 0.95, 1.3], [0.8, 0.5, 3.2], { g: 60 }); this.box([0, 1.4, 2.1], [0.78, 0.65, 1.7], { g: gv });
      this.box([0, 2.0, 0], [1.05, 1.25, 1.25], { g: 34 }); this.box([0, 2.67, 0], [1.15, 0.08, 1.35], { g: gv });
      this.box([0, 1.62, 1.9], [0.12, 0.6, 0.12], { g: 70 });
    }
    // luzes (claras quando acesas, escuras quando apagadas — sem cor)
    const zf = combine ? 2.7 : 2.98, yf = combine ? 3.0 : 1.48;
    [0.3, -0.3].forEach(x => this.box([x, yf, zf], [0.18, 0.1, 0.05], { g: (L & 1) || (L & 8) ? 255 : 70, glow: (L & 1) || (L & 8) }));
    [0.45, -0.45].forEach(x => { this.box([x, combine ? 3.9 : 2.74, combine ? 2.4 : 0.62], [0.14, 0.1, 0.06], { g: L & 4 ? 255 : 70, glow: L & 4 }); this.box([x, combine ? 3.9 : 2.74, combine ? -2.4 : -0.62], [0.14, 0.1, 0.06], { g: L & 2 ? 255 : 70, glow: L & 2 }); });
    if (v.beacon) this.box([0.35, combine ? 4.0 : 2.82, combine ? 1.4 : -0.3], [0.14, 0.16, 0.14], { g: blink ? 255 : 90, glow: blink });
    const tl = v.turn | 0; [[0.55, 1], [-0.55, 2]].forEach(([x, side]) => this.box([x, combine ? 2.8 : 2.0, combine ? 2.6 : 0.66], [0.08, 0.08, 0.04], { g: ((tl === side || tl === 3) && blink) ? 255 : 60, glow: (tl === side || tl === 3) && blink }));
    if ((L & 1) || (L & 4)) this.ground([[-1.6, 0.02, 3.2], [1.6, 0.02, 3.2], [5, 0.02, 14], [-5, 0.02, 14]], 255, 0.06);
    // implementos
    let rearZ = combine ? -2.8 : -1.4;
    for (const im of T.impls) {
      const g = hi(im.id) ? 235 : 160, lift = im.lift != null ? im.lift : (im.lowered ? 0 : 1), fp = im.fold ? (im.fold.progress != null ? im.fold.progress : (im.fold.unfolded ? 1 : 0)) : 1;
      const W = Math.max(0.8, im.workWidth || im.width || 1.6), comp = im.id;
      if (im.position === 'front') {
        const z = combine ? 4.6 : 3.8;
        if (W > 2) { this.box([0, 0.45 + lift * 0.7, z], [W, 0.55, 1.1], { g, comp }); this.box([0, 0.9 + lift * 0.7, z + 0.3], [W, 0.12, 0.2], { g: g - 40, comp }); }
        else this.box([0, 0.75, z - 0.4], [0.95, 0.7, 0.6], { g, comp });
        continue;
      }
      const trailed = im.position === 'trailed', art = trailed ? wrapPi((im.heading != null ? im.heading : v.heading) - v.heading) : 0, off = Math.abs(im.offset || 4);
      const hy = 0.35 + lift * 0.9, base = [0, 0, rearZ - (trailed ? 0 : 0.4)];
      if (!trailed) { [0.42, -0.42].forEach(x => this.box([x, 0.55 + hy / 2, rearZ + 0.1], [0.1, 0.1, 1.0], { g: 90, comp, rx: -0.5 + lift * 0.5, px: [x, 0.8, rearZ + 0.6] })); }
      else this.box([0, 0.55, rearZ - off / 2], [0.12, 0.12, off], { g: 80, comp, base, ry: -art });
      const cz = rearZ - off * (trailed ? 1 : 0.55), center = [0, trailed ? 0.9 : hy, cz], core = Math.min(W, 3);
      const o = { g, comp, base, ry: -art };
      this.box(center, [core, 0.55, 1.2], o);
      if (W > core + 0.2) { const ww = (W - core) / 2, a = (1 - fp) * Math.PI * 0.48;
        this.box([core / 2 + ww / 2, center[1], cz], [ww, 0.3, 0.8], Object.assign({}, o, { rz: a, pz: [core / 2, center[1] + 0.15] }));
        this.box([-core / 2 - ww / 2, center[1], cz], [ww, 0.3, 0.8], Object.assign({}, o, { rz: -a, pz: [-core / 2, center[1] + 0.15] })); }
      if (trailed) { [W > 4 ? 1.1 : 0.9, -(W > 4 ? 1.1 : 0.9)].forEach(x => this.wheel([x, 0.55, cz], 0.55, 0.35, spin, 0, comp)); }
      if ((im.fillUnits || []).length) this.box([0, center[1] + 0.75, cz], [Math.min(core, 2.4), 0.9, 1.0], o);
      if (im.cover) this.box([0, center[1] + 1.25, cz], [Math.min(core, 2.4), 0.06, 1.0], Object.assign({}, o, { rx: im.cover.open ? -1.1 : 0, px: [0, center[1] + 1.25, cz - 0.5], g: g + 20 }));
      if (im.working || (im.lowered && im.turnedOn)) this.ground([[-W / 2, 0.015, cz - 0.6], [W / 2, 0.015, cz - 0.6], [W / 2, 0.015, cz - 12], [-W / 2, 0.015, cz - 12]], 140, 0.5);
      rearZ = cz - 1.2;
    }
    this.focusZ = Math.max(-6, rearZ / 2);
  },
  draw(ctx, W, H, dt) {
    this.t += dt; this.setup(W, H, dt); this.build();
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#161616'); bg.addColorStop(1, '#090909'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (!T.vehicle) { ctx.fillStyle = '#A5A5A5'; ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Sem máquina conectada', W / 2, H / 2); return; }
    this.faces.sort((a, b) => b.z - a.z);
    for (const f of this.faces) {
      ctx.beginPath(); f.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath();
      const g = Math.round(clamp(f.g * f.sh, 0, 255)); ctx.globalAlpha = f.a || 1; ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fill(); ctx.globalAlpha = 1;
      if (!f.flat) { ctx.strokeStyle = f.comp === this.sel && f.comp != null ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.35)'; ctx.lineWidth = f.comp === this.sel ? 1.2 : 0.6; ctx.stroke(); }
      if (f.glow) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 0; }
    }
  },
  pick(x, y) {
    for (let i = this.faces.length - 1; i >= 0; i--) {
      const f = this.faces[i]; if (f.comp == null) continue; let c = false; const p = f.pts;
      for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (((p[a].y > y) !== (p[b].y > y)) && (x < (p[b].x - p[a].x) * (y - p[a].y) / (p[b].y - p[a].y + 1e-9) + p[a].x)) c = !c;
      if (c) return f.comp;
    }
    return null;
  }
};
