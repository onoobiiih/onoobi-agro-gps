/* =====================================================================
   Categorias de equipamento (FS25) → operação, interface e padrões de trabalho
   Velocidade/raio aqui são PADRÕES DO APP para orientar o piloto quando o
   jogo não informa; nunca são apresentados como especificação do fabricante.
   ===================================================================== */
const OPS = {
  plantio: { name: 'Plantio', icon: '⋮⋮', speed: 8 }, semeadura: { name: 'Semeadura', icon: '⋮⋮', speed: 11 }, pulverizacao: { name: 'Pulverização', icon: '⌇', speed: 16 },
  adubacao: { name: 'Adubação', icon: '∴', speed: 14 }, calcario: { name: 'Aplicação de calcário', icon: '∴', speed: 12 }, colheita: { name: 'Colheita', icon: '≋', speed: 7 },
  gradagem: { name: 'Gradagem', icon: '≡', speed: 12 }, preparo: { name: 'Preparo de solo', icon: '≡', speed: 11 }, subsolagem: { name: 'Subsolagem', icon: '⊥', speed: 8 },
  aracao: { name: 'Aração', icon: '⌒', speed: 9 }, enfardamento: { name: 'Enfardamento', icon: '▭', speed: 10 }, silagem: { name: 'Silagem', icon: '≋', speed: 9 },
  rocagem: { name: 'Roçagem', icon: '⟋', speed: 12 }, transporte: { name: 'Transporte / transbordo', icon: '▬', speed: 25 }, deslocamento: { name: 'Deslocamento', icon: '→', speed: 25 }
};
const CAT_RULES = [
  [/planter/i, 'plantio', 7], [/seeder|sowing|directseed/i, 'semeadura', 6], [/sprayer/i, 'pulverizacao', 9], [/lime/i, 'calcario', 8], [/fertili[sz]erspread|spreader|slurry|manure/i, 'adubacao', 8],
  [/cutter|harvester|combine|header/i, 'colheita', 9], [/forage/i, 'silagem', 9], [/subsoil/i, 'subsolagem', 7], [/plow|plough/i, 'aracao', 6], [/disc|harrow|cultivat|roller|spader|mulcher/i, 'gradagem', 7],
  [/baler|bale/i, 'enfardamento', 6], [/mower|windrow|tedder|rake/i, 'rocagem', 6], [/trailer|auger|tipper|dolly/i, 'transporte', 8]
];
function catInfo(category, fill) {
  const c = String(category || '');
  if ((fill || []).some(f => /LIME/i.test(f.type))) return { op: 'calcario', radius: 8 };
  for (const [re, op, r] of CAT_RULES) if (re.test(c)) return { op, radius: r };
  return { op: 'deslocamento', radius: 7 };
}

/* =====================================================================
   Camada de cobertura do solo — monocromática: tons de cinza e padrões
   trabalhada = cinza médio · sobreposta = trama cruzada clara
   falha = listras brancas diagonais · exclusão = máscara (não conta área)
   ===================================================================== */
const Coverage = {
  cell: 0.5, ox: 0, oz: 0, w: 0, h: 0,
  pass: null, cnt: null, inField: null, gap: null, excl: null, img: null, canvas: null, ctx: null, dirty: false,
  fieldCells: 0, coveredCells: 0, overlapCells: 0, gapCells: 0, curPass: 1, segments: [],
  init(poly, exclusions) {
    const bb = Geo.bbox(poly), m = 6;
    this.ox = bb[0] - m; this.oz = bb[1] - m;
    this.w = Math.ceil((bb[2] - bb[0] + 2 * m) / this.cell); this.h = Math.ceil((bb[3] - bb[1] + 2 * m) / this.cell);
    const N = this.w * this.h;
    this.pass = new Uint16Array(N); this.cnt = new Uint8Array(N); this.inField = new Uint8Array(N); this.gap = new Uint8Array(N); this.excl = new Uint8Array(N);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const p = [this.ox + (i + .5) * this.cell, this.oz + (j + .5) * this.cell]; if (Geo.inside(p, poly)) this.inField[j * this.w + i] = 1; }
    this.canvas = document.createElement('canvas'); this.canvas.width = this.w; this.canvas.height = this.h;
    this.ctx = this.canvas.getContext('2d'); this.img = this.ctx.createImageData(this.w, this.h);
    this.coveredCells = this.overlapCells = this.gapCells = 0; this.curPass = 1; this.segments = [];
    this.setExclusions(exclusions || []);
  },
  setExclusions(list) {
    if (!this.excl) return; this.excl.fill(0);
    for (const z of list) {
      const bb = Geo.bbox(z.poly), cs = this.cell;
      for (let j = Math.max(0, Math.floor((bb[1] - this.oz) / cs)); j <= Math.min(this.h - 1, Math.floor((bb[3] - this.oz) / cs)); j++)
        for (let i = Math.max(0, Math.floor((bb[0] - this.ox) / cs)); i <= Math.min(this.w - 1, Math.floor((bb[2] - this.ox) / cs)); i++)
          if (Geo.inside([this.ox + (i + .5) * cs, this.oz + (j + .5) * cs], z.poly)) this.excl[j * this.w + i] = 1;
    }
    this.fieldCells = 0; for (let k = 0; k < this.inField.length; k++) if (this.inField[k] && !this.excl[k]) this.fieldCells++;
    this.refreshAll();
  },
  idx(x, z) { const i = Math.floor((x - this.ox) / this.cell), j = Math.floor((z - this.oz) / this.cell); return (i < 0 || j < 0 || i >= this.w || j >= this.h) ? -1 : j * this.w + i; },
  isCovered(x, z) { const k = this.idx(x, z); return k >= 0 && this.cnt[k] > 0; },
  isExcluded(x, z) { const k = this.idx(x, z); return k >= 0 && this.excl[k] === 1; },
  coveredByOther(x, z) { const k = this.idx(x, z); return k >= 0 && this.cnt[k] > 0 && this.pass[k] !== this.curPass; },
  newPass() { this.curPass = (this.curPass % 65000) + 1; },
  setPx(k) {
    const o = k * 4, d = this.img.data, i = k % this.w, j = (k / this.w) | 0, cab = (S.appTheme || 'cabine') !== 'mono';
    const put = (r, g, b, a) => { d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a; };
    if (this.gap[k] && S.showGaps) { const s = ((i + j) >> 1) & 1; return cab ? put(s ? 250 : 30, s ? 214 : 30, s ? 0 : 30, 235) : put(s ? 255 : 30, s ? 255 : 30, s ? 255 : 30, 235); }
    const c = this.cnt[k];
    if (!c) { d[o + 3] = 0; return; }
    if (c > 1 && S.showOverlap) { const x = ((i + j) & 3) === 0 || (((i - j) % 4 + 4) % 4) === 0; return cab ? (x ? put(120, 20, 20, 235) : put(214, 48, 39, 220)) : put(x ? 255 : 190, x ? 255 : 190, x ? 255 : 190, 215); }
    return cab ? put(58, 166, 53, 215) : put(120, 120, 120, 175);
  },
  repaint() { if (!this.img) return; for (let k = 0; k < this.w * this.h; k++) this.setPx(k); this.dirty = true; },
  paintQuad(q) {
    const bb = Geo.bbox(q), cs = this.cell;
    const i0 = Math.max(0, Math.floor((bb[0] - this.ox) / cs)), i1 = Math.min(this.w - 1, Math.floor((bb[2] - this.ox) / cs));
    const j0 = Math.max(0, Math.floor((bb[1] - this.oz) / cs)), j1 = Math.min(this.h - 1, Math.floor((bb[3] - this.oz) / cs));
    let newC = 0, ovC = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const p = [this.ox + (i + .5) * cs, this.oz + (j + .5) * cs]; if (!Geo.inside(p, q)) continue;
      const k = j * this.w + i; if (this.pass[k] === this.curPass) continue;
      const counts = this.inField[k] && !this.excl[k];
      if (this.cnt[k] === 0) { if (counts) { this.coveredCells++; newC++; } } else if (this.cnt[k] === 1 && counts) { this.overlapCells++; ovC++; }
      if (this.gap[k]) { this.gap[k] = 0; this.gapCells--; }
      this.cnt[k] = Math.min(255, this.cnt[k] + 1); this.pass[k] = this.curPass; this.setPx(k);
    }
    this.dirty = true; return { newC, ovC };
  },
  scanGaps(normal) {
    const n = normal || [1, 0], steps = Math.ceil(2.5 / this.cell), cs = this.cell; let g = 0;
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const k = j * this.w + i; if (!this.inField[k] || this.excl[k] || this.cnt[k]) { if (this.gap[k]) { this.gap[k] = 0; this.setPx(k); } continue; }
      const x = this.ox + (i + .5) * cs, z = this.oz + (j + .5) * cs; let a = false, b = false;
      for (let s = 1; s <= steps && !(a && b); s++) { if (!a && this.isCovered(x + n[0] * s * cs, z + n[1] * s * cs)) a = true; if (!b && this.isCovered(x - n[0] * s * cs, z - n[1] * s * cs)) b = true; }
      const isGap = a && b ? 1 : 0; if (isGap !== this.gap[k]) { this.gap[k] = isGap; this.setPx(k); this.dirty = true; } g += isGap;
    }
    this.gapCells = g;
  },
  refreshAll() { if (!this.cnt) return; for (let k = 0; k < this.cnt.length; k++) this.setPx(k); this.dirty = true; },
  flush() { if (this.dirty && this.ctx) { this.ctx.putImageData(this.img, 0, 0); this.dirty = false; } },
  stats() {
    const a = this.cell * this.cell;
    return { fieldHa: this.fieldCells * a / 1e4, coveredHa: this.coveredCells * a / 1e4, overlapHa: this.overlapCells * a / 1e4, gapHa: this.gapCells * a / 1e4,
      pct: this.fieldCells ? Math.min(100, this.coveredCells / this.fieldCells * 100) : 0, overlapPct: this.coveredCells ? this.overlapCells / this.coveredCells * 100 : 0 };
  },
  snapshot() { this.flush(); try { const c = document.createElement('canvas'), s = Math.min(1, 240 / Math.max(this.w, this.h)); c.width = this.w * s; c.height = this.h * s; const x = c.getContext('2d'); x.fillStyle = INK.field; x.fillRect(0, 0, c.width, c.height); x.drawImage(this.canvas, 0, 0, c.width, c.height); return c.toDataURL('image/png'); } catch (e) { return null; } }
};
