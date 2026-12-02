/* =====================================================================
   MODO MONITOR DE CABINE — o app vira o monitor do equipamento.
   Páginas de trabalho com módulos (como os monitores agrícolas reais),
   barra de atalhos, menu de aplicações e editor de páginas.
   Cada tela/aparelho escolhe sua página (endereço #monitor-<página>).
   Desenho próprio: não usa marcas, logotipos nem ícones de fabricantes.
   ===================================================================== */
const DI = { // ícones do monitor (traço)
  setup: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4"/>', work: '<path d="M12 4a8 8 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0"/>', sec: '<path d="M3 20l4-14h10l4 14M9 6l-1 14M15 6l1 14"/>',
  steer: '<path d="M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M3.5 10l5.6 1M14.9 11l5.6-1M12 15v6"/>', guide: '<path d="M12 3v18M7 8l5-5 5 5M5 21h14"/>', quick: '<path d="M5 19L19 5M15 5h4v4M4 9h6M7 6v6"/>',
  swap: '<path d="M7 4v16M17 4v16M4 8l3-4 3 4M14 16l3 4 3-4"/>', uturn: '<path d="M8 20V9a4 4 0 0 1 8 0v11M13 17l3 3 3-3"/>', gauge: '<path d="M4 16a8 8 0 1 1 16 0M12 16l4-5"/>', menu: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>', sat: '<path d="M5 19l4-4M9 9l6 6M13 5l6 6-4 4-6-6zM4 14a6 6 0 0 0 6 6"/>', bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',
  area: '<path d="M4 20L10 4h10l-6 16zM8 12h10"/>', dist: '<path d="M4 12h16M4 8v8M20 8v8M8 12l-2-2M8 12l-2 2M16 12l2-2M16 12l2 2"/>', clock: '<path d="M12 3a9 9 0 1 0 .01 0M12 7v5l3 2"/>', tank: '<path d="M6 6h12v14H6zM9 3h6v3M6 12h12"/>',
  drop: '<path d="M12 3s6 6 6 11a6 6 0 0 1-12 0c0-5 6-11 6-11z"/>', seed: '<path d="M12 21V9M12 9c-3 0-5-2-5-5 3 0 5 2 5 5zM12 9c3 0 5-2 5-5-3 0-5 2-5 5z"/>', hitch: '<path d="M12 3v10M8 9l4 4 4-4M5 17h14M7 21h10"/>', pto: '<path d="M12 3a9 9 0 1 0 .01 0M12 3v9l6 4"/>',
  engine: '<path d="M4 10h3l2-3h6v3h3v8h-3v2H9v-2H4z"/>', fuel: '<path d="M5 20V5h9v15M5 11h9M14 8l4 3v7a1 1 0 0 0 2 0V9l-3-3"/>', light: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>', truck: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 .01 0M17 19a2 2 0 1 0 .01 0"/>',
  pages: '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>', palette: '<path d="M12 3a9 9 0 0 0 0 18c1 0 1.5-.8 1.5-1.5 0-1-.8-1.2-.8-2 0-.8.6-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM7.5 11a1 1 0 1 0 .01 0M11 7a1 1 0 1 0 .01 0M16 8a1 1 0 1 0 .01 0"/>',
  screen: '<path d="M3 4h18v12H3zM8 20h8M12 16v4"/>', exit: '<path d="M14 4h6v16h-6M10 8l-4 4 4 4M6 12h10"/>', cal: '<path d="M4 6h16M7 6v12M4 18h16M12 10l3 3-3 3"/>', wrench: '<path d="M14 6a4 4 0 0 0 5 5l-9 9a2 2 0 0 1-3-3l9-9a4 4 0 0 0-2-2z"/>',
  head: '<path d="M4 18h16M4 6h16M8 18V6M16 18V6"/>', plan: '<path d="M4 4h16v16H4zM4 9h16M4 14h16M9 4v16"/>', auto: '<path d="M5 12h4l2-5 2 10 2-5h4"/>', fields: '<path d="M3 17l6-12 6 7 6-5v13H3z"/>', fleet: '<path d="M3 10h8v6H3zM13 8h8v8h-8M6 19a1.5 1.5 0 1 0 .01 0M17 19a1.5 1.5 0 1 0 .01 0"/>',
  report: '<path d="M6 3h9l3 3v15H6zM9 13v4M12 10v7M15 15v2"/>', diag: '<path d="M3 12h4l2-6 4 12 2-6h6"/>', radio: '<path d="M7 3l7 4M5 7h14v14H5zM9 12h6M9 16h6"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>', on: '<path d="M12 2v10M6.3 6.3a8 8 0 1 0 11.4 0"/>', fold: '<path d="M4 18L12 6l8 12"/>', cover: '<path d="M4 14h16M6 14l2-6h8l2 6M4 18h16"/>', pipe: '<path d="M4 18h6l8-10"/>',
  play: '<path d="M7 4l12 8-12 8z"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', recenter: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 .01 0"/>'
};
const dFields = keys => keys.filter(k => SCHEMA[k]).map(fieldHTML).join('');
const dsv = (k, c = '') => `<svg class="di ${c}" viewBox="0 0 24 24">${DI[k] || ''}</svg>`;

const LAYOUTS = {
  full: { name: 'Tela inteira', areas: ['a'], css: '"a"' },
  main: { name: 'Principal + 2 laterais', areas: ['a', 'b', 'c'], css: '"a a b" "a a c"' },
  side: { name: '2 laterais + principal', areas: ['b', 'a', 'c'], css: '"b a a" "c a a"' },
  quad: { name: '4 iguais', areas: ['a', 'b', 'c', 'd'], css: '"a b" "c d"' },
  vt: { name: 'Implemento (com coluna de botões)', areas: ['a', 'b', 'c', 'd', 'e'], css: '"a a a e" "b c d e"' },
  run: { name: '8 módulos (painel do trator)', areas: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], css: '"a b c d" "e f g h"' }
};
const DEFAULT_PAGES = [
  { id: 'orientacao', name: 'Orientação', layout: 'main', mods: ['guia', 'totais', 'contadores'] },
  { id: 'pulverizacao', name: 'Pulverização', layout: 'main', mods: ['pulverizador', 'cobertura', 'contadores'] },
  { id: 'plantio', name: 'Plantio', layout: 'quad', mods: ['plantadeira', 'guia3d', 'contadores', 'secoes'] },
  { id: 'colheita', name: 'Colheita', layout: 'main', mods: ['colheita', 'frota', 'contadores'] },
  { id: 'trator', name: 'Trator', layout: 'run', mods: ['engates', 'motor', 'transmissao', 'tracao', 'combustivel', 'luzes', 'piloto', 'relogio'] },
  { id: 'implemento', name: 'Implemento', layout: 'vt', mods: ['implemento', 'guia', 'contadores', 'velocidade', 'comandos'] },
  { id: 'guia-simples', name: 'Guia simples', layout: 'full', mods: ['simples'] },
  { id: 'menu', name: 'Menu', layout: 'menu', mods: [] }
];
const DS = { open: false, pages: Store.get('dispPages', null) || DEFAULT_PAGES.map(p => Object.assign({}, p, { mods: p.mods.slice() })), page: Store.get('dispPage', 'orientacao'), zoom: 3.4, menuTab: 'maq', meas: {} };
const dsPage = () => DS.pages.find(p => p.id === DS.page) || DS.pages[0];
const dTheme = () => (S.appTheme || 'cabine') === 'mono' ? 'mono' : (S.dispTheme === 'escuro' ? 'escuro' : 'verde');
const savePages = () => Store.set('dispPages', DS.pages);

/* ------------------------------ helpers de dados ------------------------------ */
const workFill = () => (T.impl.fillUnits || []).find(f => f.cap > 0 && !/DIESEL|DEF|AIR/.test(f.type));
const grainFill = () => [T.vehicle, ...T.impls].flatMap(o => (o || {}).fillUnits || []).find(f => f.cap > 0 && /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE|GRAIN|POTATO|SUGAR/.test(f.type));
const isWorking = () => !!(T.impl.id != null && T.impl.lowered && T.impl.on && T.vehicle && T.vehicle.speed > 0.5);
const n0 = (v, d = 0) => v == null || isNaN(v) ? '—' : fmt(v, d);
/* taxa medida = queda do reservatório ÷ área trabalhada (L/ha), por tipo */
function measureRates() {
  const st = Coverage.stats(), area = st.coveredHa;
  for (const f of (T.impl.fillUnits || [])) {
    if (!(f.cap > 0) || /DIESEL|DEF|AIR/.test(f.type)) continue; const m = DS.meas[f.type] || (DS.meas[f.type] = { l: f.level, a: area, rate: null });
    const dl = m.l - f.level, da = area - m.a; if (da > 0.02 && dl >= 0) { m.rate = m.rate == null ? dl / da : lerp(m.rate, dl / da, 0.3); m.l = f.level; m.a = area; } else if (dl < 0) { m.l = f.level; m.a = area; }
  }
}
function pilotChecks() {
  const v = T.vehicle; return [
    ['Conexão com a máquina', !!(T.live && v)], ['Veículo aceita piloto', Remote.has(v, 'pilot')], ['Linha de orientação', !!G.pattern], ['Implemento reconhecido', T.impl.id != null && T.impl.width > 0],
    ['Motor ligado', !!(v && v.engineOn)], ['Sem parada de emergência', !T.emergency]];
}

/* ------------------------------ catálogo de módulos ------------------------------ */
const MODS = {
  guia: { name: 'Mapa de orientação', bare: true, html: () => `<div class="d-xtebox"><b id="dx">—</b></div><div class="d-maplab" data-dl="op"></div><canvas data-canvas="guia"></canvas><div class="d-mapbtns"><button data-zoom="1.3">${dsv('plus')}</button><button data-zoom="0.77">${dsv('minus')}</button></div>`,
    draw(c) { const v = T.vehicle, [W, H] = sizeCanvas(c), view = v ? { cx: v.x, cz: v.z, scale: DS.zoom * DPR(), rot: Math.PI + v.h, ay: 0.66 } : Map2D.fit(T.field.poly, W, H); Map2D.draw(c.getContext('2d'), W, H, view, { mini: false }); } },
  guia3d: { name: 'Vista 3D', bare: true, html: () => `<div class="d-xtebox"><b data-dl="xte">—</b></div><canvas data-canvas="guia3d"></canvas>`, draw(c, dt) { const [W, H] = sizeCanvas(c); View3D.draw(c.getContext('2d'), W, H, dt); } },
  cobertura: { name: 'Mapa de cobertura', bare: true, html: () => `<div class="d-maplab" data-dl="op"></div><canvas data-canvas="cob"></canvas>`, draw(c) { const [W, H] = sizeCanvas(c); Map2D.draw(c.getContext('2d'), W, H, Map2D.fit(T.field.poly, W, H, 10), { mini: true }); } },
  simples: { name: 'Guia simples (barra de luz)', bare: true, html: () => `<div class="d-simple"><div class="d-sleds" id="dsLeds">${'<i></i>'.repeat(9)}</div>
      <div class="d-stop"><span>${dsv('guide')}<b data-dl="line">—</b></span><span>${dsv('area')}<b data-dl="wid">—</b></span><span class="d-off"><b data-dl="offm">—</b></span><span>${dsv('gauge')}<b data-dl="spd">—</b></span><span>${dsv('area')}<b data-dl="ha">—</b></span></div>
      <div class="d-smap"><canvas data-canvas="simples"></canvas><div class="d-mapbtns r"><button data-zoom="1.3">${dsv('plus')}</button><button data-zoom="0.77">${dsv('minus')}</button><button data-act="quick">${dsv('quick')}</button><button data-act="pilot">${dsv('steer')}</button></div></div>
      <div class="d-ssecs" data-dl="tri"></div></div>`,
    draw(c) { const v = T.vehicle, [W, H] = sizeCanvas(c); if (!v) return; Map2D.draw(c.getContext('2d'), W, H, { cx: v.x, cz: v.z, scale: DS.zoom * 1.4 * DPR(), rot: Math.PI + v.h, ay: 0.7 }); } },
  contadores: { name: 'Contadores', html: () => `<div class="d-cnt"><div>${dsv('area')}<b data-dl="ha">—</b><small>ha</small></div><div>${dsv('dist')}<b data-dl="m">—</b><small>m</small></div><div><span class="d-tag">Trabalho</span>${dsv('clock')}<b data-dl="h">—</b><small>h</small></div><div><span class="d-tag">Média</span>${dsv('gauge')}<b data-dl="avg">—</b><small>km/h</small></div></div>` },
  totais: { name: 'Totais do trabalho', html: () => `<div class="d-tot"><small>Talhão</small><b data-dl="field">—</b><small data-dl="op">—</small><div class="d-totv">${dsv('area')}<b data-dl="ha">—</b><small>ha</small></div><div class="d-bar"><i data-dlw="pct"></i></div><small><span data-dl="pct">—</span> concluído</small></div>` },
  local: { name: 'Localização', html: () => `<div class="d-loc"><div>${dsv('steer')}<b>${esc(S.operator)}</b><small>Operador</small></div><div>${dsv('fields')}<b data-dl="farm">—</b><small>Fazenda</small></div><div>${dsv('area')}<b data-dl="field">—</b><small>Talhão</small></div></div>` },
  velocidade: { name: 'Velocidade', html: () => `<div class="d-big"><b data-dl="spd">—</b><small>km/h</small><em>referência <span data-dl="rec">—</span> km/h</em></div>` },
  piloto: { name: 'Piloto automático', html: () => `<div class="d-pilot"><div class="d-pst" data-dl="pst">—</div><ul data-dl="pchk"></ul><button class="d-btn w" data-act="pilot">${dsv('steer')}<span data-dl="pbtn">Ativar</span></button></div>` },
  secoes: { name: 'Seções', html: () => `<div class="d-secs" data-dl="secs"></div><div class="d-row"><span>Controle de seções</span><button class="d-btn" data-act="sections"><b data-dl="scst">—</b></button></div>` },
  pulverizador: { name: 'Pulverizador', html: () => `<div class="d-spr">
      <div class="d-rates"><div><small>Taxa alvo</small><b data-dl="rT">—</b><em>L/ha</em></div><div><small>Taxa medida</small><b data-dl="rM">—</b><em>L/ha</em></div><div><small>Velocidade</small><b data-dl="spd">—</b><em>km/h</em></div></div>
      <div class="d-tankrow"><div class="d-tank"><i data-dlh="tank"></i><b data-dl="tankL">—</b><small>L</small></div><div class="d-tinfo"><b data-dl="tankN">—</b><small data-dl="refill">—</small><small>Largura <span data-dl="wid">—</span></small></div></div>
      <div class="d-boom" data-dl="boom"></div></div>` },
  plantadeira: { name: 'Plantadeira / semeadora', html: () => `<div class="d-seed"><div class="d-meter" data-dl="metA"></div><div class="d-meter" data-dl="metB"></div><div class="d-rows" data-dl="rows"></div><div class="d-row"><span>${dsv('gauge')} <b data-dl="spd">—</b> km/h</span><span>${dsv('area')} <b data-dl="ha">—</b> ha</span></div></div>` },
  colheita: { name: 'Colheita', html: () => `<div class="d-harv"><div class="d-hrow"><div><small>Cultura</small><b data-dl="crop">—</b></div><div><small>Produtividade</small><b data-dl="yield">—</b></div><div><small>Ritmo</small><b data-dl="hah">—</b></div></div>
      <div class="d-gtank"><div class="d-gbar"><i data-dlh="grain"></i></div><div><b data-dl="grainP">—</b><small data-dl="grainL">—</small><small data-dl="grainEta">—</small></div></div>
      <div class="d-hbtns">${''}<button class="d-btn" data-act="hdr">${dsv('down')}<span data-dl="hdr">Plataforma</span></button><button class="d-btn" data-act="thresh">${dsv('on')}<span data-dl="thr">Trilha</span></button><button class="d-btn" data-act="pipe">${dsv('pipe')}<span data-dl="pip">Tubo</span></button><button class="d-btn w" data-act="transfer">${dsv('truck')}<span>Transbordo</span></button></div></div>` },
  engates: { name: 'Engates e TDP', html: () => `<div class="d-hitch" data-dl="hitch"></div>` },
  motor: { name: 'Motor', html: () => `<div class="d-big"><b data-dl="rpm">—</b><small>rpm</small><div class="d-bar"><i data-dlw="load"></i></div><em>carga <span data-dl="loadP">—</span> · <span data-dl="fuelRate">—</span> L/h</em></div>` },
  transmissao: { name: 'Transmissão', html: () => `<div class="d-big"><b data-dl="spd">—</b><small>km/h</small></div><div class="d-presets" data-dl="presets"></div>` },
  tracao: { name: 'Tração e pneus', html: () => `<div data-dl="tracao"></div>` },
  combustivel: { name: 'Combustível', html: () => `<div class="d-big"><b data-dl="fuelP">—</b><small>%</small><div class="d-bar"><i data-dlw="fuel"></i></div><em><span data-dl="fuelRate">—</span> L/h · autonomia <span data-dl="auton">—</span></em></div>` },
  luzes: { name: 'Iluminação', html: () => `<div data-dl="luzes"></div>` },
  implemento: { name: 'Implemento (tela do implemento)', html: () => `<div class="d-vt"><div class="d-vthead"><b data-dl="iname">—</b><small data-dl="irate">—</small></div><div class="d-vtsvg" data-dl="isvg"></div><div class="d-vtfoot"><span><small>Velocidade</small><b data-dl="spd">—</b></span><span><small>Largura</small><b data-dl="wid">—</b></span><span><small>Restante</small><b data-dl="left">—</b></span></div></div>` },
  comandos: { name: 'Coluna de comandos', html: () => `<div class="d-cmds" data-dl="cmds"></div>` },
  alertas: { name: 'Alertas', html: () => `<div class="d-alerts" data-dl="alerts"></div>` },
  frota: { name: 'Sincronia de máquinas', html: () => `<div class="d-fleet" data-dl="fleet"></div><button class="d-btn w" data-act="transfer">${dsv('truck')}<span>Solicitar transbordo</span></button>` },
  gemeo: { name: 'Gêmeo digital', bare: true, html: () => `<canvas data-canvas="gemeo"></canvas><div class="d-maplab">Representação aproximada</div>`, draw(c, dt) { const [W, H] = sizeCanvas(c); Twin.draw(c.getContext('2d'), W, H, dt); } },
  relogio: { name: 'Data, clima e caixa', html: () => `<div class="d-clock"><b data-dl="time">—</b><small data-dl="date">—</small><small data-dl="temp">—</small><small data-dl="money">—</small></div>` }
};

/* ------------------------------ valores vivos (data-dl) ------------------------------ */
const DL = {
  xte: () => G.pattern ? (Math.abs(G.xte * 100) < 0.5 ? '0cm' : fmt(Math.abs(G.xte * 100), 0) + 'cm') : '—', op: () => `${T.impl.opName || '—'}${T.impl.seedType ? ' · ' + T.impl.seedType : ''}`,
  ha: () => fmt(Coverage.stats().coveredHa, 2), m: () => fmt(G.session.dist, 0), h: () => fmt(G.session.workTime / 3600, 1), avg: () => fmt(G.session.speedN ? G.session.speedSum / G.session.speedN : 0, 1),
  field: () => T.fieldId, farm: () => Link.hello ? 'Fazenda ' + Link.hello.bridge : (S.source === 'sim' ? 'Simulador' : '—'), pct: () => fmt(Coverage.stats().pct, 1) + '%',
  spd: () => T.vehicle ? fmt(T.vehicle.speed, 1) : '—', rec: () => fmt((T.impl.speed || 0) * G.mode().speedF, 0), wid: () => T.impl.workWidth ? fmt(T.impl.workWidth, 1) + ' m' : '—',
  line: () => G.pattern ? String(G.lineK) : '—', offm: () => G.pattern ? `${G.xte > 0.005 ? '◂ ' : ''}${fmt(Math.abs(G.xte), 2)} m${G.xte < -0.005 ? ' ▸' : ''}` : '—',
  pst: () => { const c = pilotChecks(); return G.pilot ? (G.paused ? 'PAUSADO' : 'ATIVO') : c.every(x => x[1]) ? 'PRONTO' : 'NÃO PRONTO'; }, pbtn: () => G.pilot ? 'Desativar' : 'Ativar',
  scst: () => S.sectionControl ? 'AUTO' : 'DESL', rT: () => { const f = workFill(); const r = f && (f.usePerHa || (S.rates || {})[f.type]); return r ? fmt(r, 0) : '—'; }, rM: () => { const f = workFill(), m = f && DS.meas[f.type]; return m && m.rate != null ? fmt(m.rate, 0) : '—'; },
  tankL: () => { const f = workFill(); return f ? fmt(f.level, 0) : '—'; }, tankN: () => { const f = workFill(); return f ? (f.title || f.type) : 'sem reservatório'; }, refill: () => LIVE.refill(),
  crop: () => LIVE.crop(), yield: () => UI.yieldLha ? fmt(UI.yieldLha, 0) + ' L/ha' : '—', hah: () => { const s = Reports.summary(); return s.prod ? fmt(s.prod, 2) + ' ha/h' : '—'; },
  grainP: () => { const f = grainFill(); return f ? fmt(f.level / f.cap * 100, 0) + '%' : '—'; }, grainL: () => { const f = grainFill(); return f ? `${fmt(f.level, 0)} de ${fmt(f.cap, 0)} L` : 'sem graneleiro'; }, grainEta: () => 'cheio em ' + LIVE.grainEta(),
  hdr: () => { const h = T.impls.find(i => /cutter|header/i.test(i.category || '')); return h ? (h.lowered ? 'Levantar plataforma' : 'Abaixar plataforma') : 'Sem plataforma'; }, thr: () => T.vehicle && T.vehicle.turnedOn ? 'Desligar trilha' : 'Ligar trilha', pip: () => T.vehicle && T.vehicle.pipe && T.vehicle.pipe.extended ? 'Recolher tubo' : 'Estender tubo',
  rpm: () => T.vehicle ? fmt(T.vehicle.rpm, 0) : '—', loadP: () => T.vehicle && T.vehicle.engineLoad != null ? fmt(T.vehicle.engineLoad * 100, 0) + '%' : '—', fuelRate: () => T.vehicle ? fmt(T.vehicle.fuelUsage, 1) : '—',
  fuelP: () => T.vehicle && T.vehicle.fuel != null ? fmt(T.vehicle.fuel * 100, 0) : '—', auton: () => { const v = T.vehicle; return v && v.fuelCap && v.fuelUsage > 1 ? fmt(v.fuel * v.fuelCap / v.fuelUsage, 1) + ' h' : '—'; },
  iname: () => T.impl.name || '—', irate: () => { const f = workFill(); const r = f && (f.usePerHa || (S.rates || {})[f.type]); return f ? `${f.title || f.type}${r ? ' · ' + fmt(r, 0) + ' L/ha' : ''}` : (T.impl.opName || ''); }, left: () => { const f = workFill(); return f ? fmt(f.level, 0) + ' L' : '—'; },
  time: () => { const mn = Math.floor(T.env.minutes || 0); return `${String(Math.floor(mn / 60)).padStart(2, '0')}:${String(mn % 60).padStart(2, '0')}`; }, date: () => T.env.day ? `Dia ${T.env.day} · ${MONTHS[(T.env.month || 1) - 1]}` : '—', temp: () => T.env.temp != null ? fmt(T.env.temp, 0) + ' °C' : '—', money: () => T.env.moneyText || '—'
};
const DLH = { /* trechos com HTML montado */
  pchk: () => pilotChecks().map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '✓' : '✕'} ${l}</li>`).join(''),
  secs: () => { const s = T.impl.sectionsOn || []; return s.length ? s.map((on, i) => `<i class="${on ? 'on' : T.impl.lowered ? 'low' : ''}">${i + 1}</i>`).join('') : '<small>Sem seções</small>'; },
  tri: () => { const s = T.impl.sectionsOn || []; return s.map((on, i) => `<i class="${on ? 'on' : ''}"><span>${i + 1}</span></i>`).join(''); },
  boom: () => { const s = T.impl.sectionsOn || [], n = Math.max(1, s.length || T.impl.sections || 8); return `<div class="d-boombar"></div><div class="d-nozz">${Array.from({ length: n }, (_, i) => `<i class="${s[i] ? 'on' : ''}"></i>`).join('')}</div>`; },
  metA: () => meterHTML('A', (T.impl.fillUnits || []).find(f => /SEED/.test(f.type)) || workFill()), metB: () => meterHTML('B', (T.impl.fillUnits || []).find(f => /FERTIL|LIME/.test(f.type))),
  rows: () => { const n = T.impl.rows || (Link.sim && Link.sim.impls.find(i => i.id === T.impl.id) || {}).rows || 0; return n ? Array.from({ length: Math.min(24, n) }, (_, i) => `<i class="${isWorking() ? 'on' : ''}"></i>`).join('') : ''; },
  hitch: () => { const fr = T.impls.find(i => i.position === 'front'), re = T.impls.find(i => i.position === 'rear') || T.impls.find(i => i.position === 'trailed');
    const col = (o, lbl) => { const pos = o && o.lift != null ? Math.round((o.lift) * 100) : (o ? (o.lowered ? 0 : 100) : null), can = o && Remote.has(o, 'lower'), pto = o && Remote.has(o, 'turnOn');
      return `<div class="d-hcol"><small>${lbl}</small><div class="d-hbar"><i style="height:${pos == null ? 0 : pos}%"></i></div><b>${pos == null ? '—' : pos + '%'}</b>${can ? `<div class="d-hb"><button data-ctl="${o.id}|lower|">${dsv(o.lowered ? 'up' : 'down')}</button></div>` : '<small>—</small>'}
        <small>TDP ${lbl.split(' ')[1]}</small>${pto ? `<button class="d-pto ${o.turnedOn ? 'on' : ''}" data-ctl="${o.id}|turnOn|">${o.turnedOn ? 'LIG' : 'DESL'}</button>` : '<small>—</small>'}</div>`; };
    return col(fr, 'Engate dianteiro') + col(re, 'Engate traseiro'); },
  presets: () => { const v = T.vehicle; if (!Remote.has(v, 'cruise')) return '<small>Sem controle de velocidade</small>'; return (S.cruisePresets || []).map((p, i) => `<button class="d-preset ${v.cruise.state && Math.abs(v.cruise.speed - p) < 0.2 ? 'on' : ''}" data-preset="${i}">${'ABC'[i]}<b>${fmt(p, 1)}</b></button>`).join('') + `<button class="d-preset" data-ctl="vehicle|cruise|">${dsv('gauge')}<b>${v.cruise.state ? 'DESL' : 'LIG'}</b></button>`; },
  tracao: () => { const v = T.vehicle, t = cpTiles(v, 'vehicle', ['fourWD', 'diffFront', 'diffRear']); const ti = Remote.has(v, 'tirePressure') ? `<div class="d-seg">${TIRE_MODES.map(([k, l]) => `<button data-tire="${k}" class="${v.tires && v.tires.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div><small>Pneus ${v.tires ? fmt(v.tires.wheels[0].bar, 1) + ' bar' : ''} · patinagem ${v.slip != null ? fmt(v.slip * 100, 0) + '%' : '—'}</small>` : ''; return (t || '') + ti || '<small>O FS25 base não oferece tração comutável, bloqueios ou pressão de pneus neste veículo.</small>'; },
  luzes: () => cpTiles(T.vehicle, 'vehicle', ['lights', 'beacon', 'turn']) || '<small>Sem iluminação controlável</small>',
  cmds: () => { const im = T.impls.find(i => i.id === T.impl.id), out = []; const b = (o, a, ic, on, lbl) => out.push(`<button class="d-cmd ${on ? 'on' : ''}" data-ctl="${o === T.vehicle ? 'vehicle' : o.id}|${a}|">${dsv(ic)}<span>${lbl}</span></button>`);
    if (im) { if (Remote.has(im, 'turnOn')) b(im, 'turnOn', 'on', im.turnedOn, im.turnedOn ? 'STOP' : 'START'); if (Remote.has(im, 'lower')) b(im, 'lower', im.lowered ? 'up' : 'down', im.lowered, im.lowered ? 'Levantar' : 'Abaixar'); if (Remote.has(im, 'fold')) b(im, 'fold', 'fold', im.fold && im.fold.unfolded, im.fold && im.fold.unfolded ? 'Dobrar' : 'Abrir'); if (Remote.has(im, 'cover')) b(im, 'cover', 'cover', im.cover && im.cover.open, 'Tampa'); if (Remote.has(im, 'discharge')) b(im, 'discharge', 'pipe', im.discharge, 'Descarga'); }
    const v = T.vehicle; if (v && Remote.has(v, 'light.workBack')) b(v, 'lights', 'light', (v.lights & 6) === 6, 'Luz trabalho');
    return out.join('') || '<small>Sem comandos</small>'; },
  alerts: () => Alerts.list.slice(0, 6).map(a => `<div class="${a.level}">${esc(a.text)}</div>`).join('') || '<small>Sem alertas</small>',
  fleet: () => { const f = Ops.fleet(), tr = (Ops.snap.transfers || []).filter(t => t.status !== 'concluída'); return (tr.map(t => `<div class="d-fl"><b>${esc(t.from)}</b><small>${esc(t.status)} · ${t.fill != null ? fmt(t.fill * 100, 0) + '%' : ''}</small>${t.status === 'aberta' && t.from !== S.operator ? `<button class="d-btn" data-tr="${t.id}">Aceitar</button>` : ''}</div>`).join('') || '<small>Sem pedidos de transbordo</small>') + f.slice(0, 4).map(m => `<div class="d-fl"><b>${esc(m.operator || m.name)}</b><small>${esc(m.op || m.status || '')} · ${fmt(m.speed, 0)} km/h${m.fill != null ? ' · carga ' + fmt(m.fill * 100, 0) + '%' : ''}</small></div>`).join(''); },
  isvg: () => implSVG()
};
function meterHTML(tag, f) {
  if (!f) return `<div class="d-mtag">${tag}</div><small>sem reservatório</small>`; const r = f.usePerHa || (S.rates || {})[f.type], m = DS.meas[f.type];
  return `<div class="d-mtag">${tag}</div><div class="d-mbody"><b>${esc(f.title || f.type)}</b><div class="d-bar"><i style="width:${f.level / f.cap * 100}%"></i></div><small>${fmt(f.level, 0)} / ${fmt(f.cap, 0)} L</small></div><div class="d-mrate"><small>alvo</small><b>${r ? fmt(r, 0) : '—'}</b><small>medido</small><b>${m && m.rate != null ? fmt(m.rate, 0) : '—'}</b><em>L/ha</em></div>`;
}
/* desenho do implemento conforme o tipo (genérico, próprio) */
function implSVG() {
  const im = T.impl, op = im.op || '', s = im.sectionsOn || [], n = Math.max(1, s.length || im.sections || 6), on = i => s[i] ? 'on' : '';
  const trac = `<g class="v-trac"><rect x="138" y="20" width="44" height="64" rx="8"/><rect x="128" y="24" width="12" height="22" rx="3"/><rect x="180" y="24" width="12" height="22" rx="3"/><rect x="124" y="58" width="16" height="30" rx="4"/><rect x="180" y="58" width="16" height="30" rx="4"/></g>`;
  if (im.id == null) return `<svg viewBox="0 0 320 200">${trac}<text x="160" y="150" class="v-t">Sem implemento</text></svg>`;
  if (/aduba|calc/.test(op)) return `<svg viewBox="0 0 320 200">${trac}<rect x="120" y="96" width="80" height="40" rx="6" class="v-imp"/><circle cx="140" cy="150" r="12" class="v-disc ${im.turnedOn ? 'on' : ''}"/><circle cx="180" cy="150" r="12" class="v-disc ${im.turnedOn ? 'on' : ''}"/>
    <path d="M128 160 L20 ${185} L60 195Z" class="v-fan ${on(0)}"/><path d="M192 160 L300 185 L260 195Z" class="v-fan ${on(n - 1)}"/><text x="160" y="125" class="v-t">${im.lowered ? 'ABAIXADO' : 'LEVANTADO'}</text></svg>`;
  if (/colheita/.test(op)) return `<svg viewBox="0 0 320 200"><rect x="120" y="30" width="80" height="90" rx="10" class="v-imp"/><rect x="40" y="130" width="240" height="26" rx="6" class="v-imp ${im.lowered ? 'on' : ''}"/>${Array.from({ length: n }, (_, i) => `<rect x="${46 + i * 228 / n}" y="160" width="${228 / n - 4}" height="8" rx="2" class="v-sec ${on(i)}"/>`).join('')}<text x="160" y="80" class="v-t">${im.turnedOn ? 'TRILHA LIGADA' : 'TRILHA DESL.'}</text></svg>`;
  if (/rocagem|enfard|silagem/.test(op)) return `<svg viewBox="0 0 320 200">${trac}<rect x="20" y="100" width="100" height="28" rx="6" class="v-imp ${im.lowered ? 'on' : ''}"/><rect x="200" y="100" width="100" height="28" rx="6" class="v-imp ${im.lowered ? 'on' : ''}"/><rect x="120" y="96" width="80" height="20" rx="4" class="v-imp"/><text x="160" y="160" class="v-t">${im.turnedOn ? 'LIGADO' : 'DESLIGADO'} · ${im.lowered ? 'ABAIXADO' : 'LEVANTADO'}</text></svg>`;
  const folded = im.fold && !im.fold.unfolded;
  return `<svg viewBox="0 0 320 200">${trac}<line x1="160" y1="84" x2="160" y2="104" class="v-dbar"/><rect x="${folded ? 115 : 20}" y="104" width="${folded ? 90 : 280}" height="24" rx="5" class="v-imp ${im.lowered ? 'on' : ''}"/>
    ${folded ? '' : Array.from({ length: n }, (_, i) => `<rect x="${24 + i * 272 / n}" y="134" width="${272 / n - 4}" height="12" rx="3" class="v-sec ${on(i)}"/><text x="${24 + (i + 0.5) * 272 / n}" y="160" class="v-n">${i + 1}</text>`).join('')}
    <text x="160" y="185" class="v-t">${folded ? 'DOBRADO' : (im.lowered ? 'ABAIXADO' : 'LEVANTADO')} · ${im.turnedOn ? 'LIGADO' : 'DESLIGADO'}</text></svg>`;
}

/* ------------------------------ barra de atalhos ------------------------------ */
const SHORTCUTS = [
  ['setup', 'setup', 'Configurar', null], ['work', 'work', 'Trabalho', () => isWorking()], ['sections', 'sec', 'Ctrl. seções', () => S.sectionControl], ['pilot', 'steer', 'Piloto', () => G.pilot && !G.paused],
  ['guide', 'guide', 'Orientação', null], ['quick', 'quick', 'Linha rápida', null], ['swap', 'swap', 'Trocar linha', null], ['autoturn', 'uturn', 'Manobra auto', () => G.mode().turns], ['p0', 'gauge', '', null], ['p1', 'gauge', '', null], ['p2', 'gauge', '', null], ['menu', 'menu', 'Menu', null]];
function barHTML() {
  return SHORTCUTS.map(([k, ic, l, st]) => k[0] === 'p' && k.length === 2 ? (Remote.has(T.vehicle, 'cruise') ? `<button class="d-sc preset" data-act="${k}"><span class="d-pv">${fmt((S.cruisePresets || [])[+k[1]], 1)}</span><small>${'ABC'[+k[1]]} km/h</small><em data-scst="${k}"></em></button>` : '')
    : `<button class="d-sc ${k === 'menu' ? 'menu' : ''}" data-act="${k}">${dsv(ic)}<small>${l}</small>${st ? `<em data-scst="${k}">—</em>` : ''}</button>`).join('');
}
function updateBar() {
  SHORTCUTS.forEach(([k, , , st]) => { const e = $(`#dsp [data-scst="${k}"]`); if (!e) return; let on;
    if (k[0] === 'p' && k.length === 2) { const v = T.vehicle, p = (S.cruisePresets || [])[+k[1]]; on = !!(v && v.cruise && v.cruise.state && Math.abs(v.cruise.speed - p) < 0.2); }
    else on = st(); e.textContent = on ? 'LIG' : 'DESL'; e.className = on ? 'on' : ''; });
  const pend = Remote.isPending(T.impl.id, 'turnOn') || Remote.isPending(T.impl.id, 'lower'); const w = $('#dsp [data-act="work"]'); if (w) w.classList.toggle('pend', pend);
}
function dsAct(a, el) {
  Snd.click(); vibrate(12); const v = T.vehicle, im = T.impl;
  switch (a) {
    case 'setup': return dsSetup(); case 'menu': return dsGo('menu'); case 'guide': return dsGo('orientacao');
    case 'work': { if (im.id == null) return toast('Sem implemento de trabalho', 'warn'); const w = isWorking() || (im.lowered && im.on); if (!w && im.fold && !im.fold.unfolded) { toast('Desdobrando antes de trabalhar…'); implCmd('fold', true); return; } if (Remote.has(im, 'turnOn')) setImplOn(!w); if (Remote.has(im, 'lower')) setImplLowered(!w); return; }
    case 'sections': S.sectionControl = !S.sectionControl; saveSettings(); if (Sync.mirror) Sync.ui('set', ['sectionControl', S.sectionControl]); return toast('Controle de seções ' + (S.sectionControl ? 'automático' : 'desligado'));
    case 'pilot': return G.setPilot(!G.pilot);
    case 'quick': if (!v) return; return G.abFromAngle(Math.round(compass(v.h)));
    case 'swap': return dsLines();
    case 'autoturn': { const m = G.mode().turns ? 'semi' : 'auto'; S.pilotMode = m; saveSettings(); if (Sync.mirror) Sync.ui('set', ['pilotMode', m]); return toast('Manobra automática ' + (m === 'auto' ? 'ligada' : 'desligada (semiautomático)')); }
    case 'p0': case 'p1': case 'p2': { const p = (S.cruisePresets || [])[+a[1]]; return Remote.send('vehicle', 'cruise', { speed: p, state: 1 }, `Velocidade ${'ABC'[+a[1]]} ${fmt(p, 1)} km/h`); }
    case 'sectionsT': return;
    case 'hdr': { const h = T.impls.find(i => /cutter|header/i.test(i.category || '')); if (h) Remote.send(h.id, 'lower', !h.lowered, h.lowered ? 'Levantar plataforma' : 'Abaixar plataforma'); return; }
    case 'thresh': if (Remote.has(v, 'turnOn')) Remote.send('vehicle', 'turnOn', !v.turnedOn, 'Trilha'); else toast('Sem trilha controlável', 'warn'); return;
    case 'pipe': { const o = [v, ...T.impls].find(x => Remote.has(x, 'pipe')); if (!o) return toast('Sem tubo de descarga', 'warn'); return Remote.send(o === v ? 'vehicle' : o.id, 'pipe', !(o.pipe && o.pipe.extended), 'Tubo de descarga'); }
    case 'transfer': return Ops.requestTransfer();
  }
}

/* ------------------------------ montagem do monitor ------------------------------ */
function dsBuild() {
  if ($('#dsp')) return;
  const el = document.createElement('div'); el.id = 'dsp'; el.className = 'dsp hidden';
  el.innerHTML = `<header class="d-title"><button class="d-tname" id="dTitle"><span id="dTname">—</span> ▾</button><span class="d-sync" id="dSync"></span>
    <div class="d-status"><span class="num" id="dClock">—</span><span id="dCloud">${dsv('cloud')}</span><span class="d-sig" id="dSig">${dsv('sat')}<small id="dSigT">—</small><i></i><i></i><i></i><i></i></span><button id="dBell">${dsv('bell')}<em id="dBellN" class="hidden"></em></button></div>
    <button class="d-arrow" id="dPrev" aria-label="Página anterior">←</button><button class="d-arrow" id="dNext" aria-label="Próxima página">→</button></header>
    <main class="d-page" id="dPage"></main><footer class="d-scbar" id="dBar"></footer>`;
  document.body.appendChild(el);
  $('#dTitle').onclick = dsPagesSheet; $('#dPrev').onclick = () => dsCycle(-1); $('#dNext').onclick = () => dsCycle(1); $('#dBell').onclick = () => dsAlertsSheet();
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (a) return dsAct(a.dataset.act, a);
    const z = e.target.closest('[data-zoom]'); if (z) { DS.zoom = clamp(DS.zoom * +z.dataset.zoom, 0.4, 30); return; }
    const t = e.target.closest('[data-tire]'); if (t) return Remote.send('vehicle', 'tireMode', t.dataset.tire, 'Pneus');
    const p = e.target.closest('[data-preset]'); if (p) return dsAct('p' + p.dataset.preset);
    const tr = e.target.closest('[data-tr]'); if (tr) return Ops.setTransfer(tr.dataset.tr, 'a caminho');
    const mt = e.target.closest('[data-mt]'); if (mt) { DS.menuTab = mt.dataset.mt; return dsRender(); }
    const mi = e.target.closest('[data-mi]'); if (mi) return dsMenuItem(mi.dataset.mi);
  });
  let sx = null; el.addEventListener('touchstart', e => { if (e.target.closest("canvas,.d-scbar,input")) return; sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 90) dsCycle(dx < 0 ? 1 : -1); });
}
function dsOpen(page) {
  dsBuild(); if (page && DS.pages.some(p => p.id === page)) DS.page = page; DS.open = true; Store.set('dispOpen', true); Store.set('dispPage', DS.page);
  $('#dsp').classList.remove('hidden'); document.body.classList.add('dspon'); dsRender();
  try { history.replaceState(null, '', '#monitor-' + DS.page); } catch (e) {}
}
function dsClose(area, sub) { DS.open = false; Store.set('dispOpen', false); const d = $('#dsp'); if (d) d.classList.add('hidden'); document.body.classList.remove('dspon'); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} if (area) go(area, sub); }
function dsGo(id) { DS.page = id; Store.set('dispPage', id); try { history.replaceState(null, '', '#monitor-' + id); } catch (e) {} dsRender(); }
function dsCycle(d) { const i = DS.pages.findIndex(p => p.id === DS.page); dsGo(DS.pages[(i + d + DS.pages.length) % DS.pages.length].id); }
function dsRender() {
  const d = $('#dsp'); if (!d) return; const pg = dsPage();
  d.className = 'dsp t-' + dTheme(); $('#dTname').textContent = pg.name; $('#dBar').innerHTML = barHTML();
  const page = $('#dPage');
  if (pg.layout === 'menu') page.innerHTML = dsMenuHTML(), page.style.gridTemplateAreas = '', page.className = 'd-page d-menu';
  else {
    const L = LAYOUTS[pg.layout] || LAYOUTS.main; page.className = 'd-page L-' + pg.layout; page.style.gridTemplateAreas = L.css;
    page.innerHTML = L.areas.map((ar, i) => { const id = pg.mods[i] || 'contadores', M = MODS[id] || MODS.contadores; return `<section class="d-mod ${M.bare ? 'bare' : ''} m-${id}" style="grid-area:${ar}" data-mod="${id}">${M.bare ? '' : `<h4>${M.name}</h4>`}<div class="d-in">${M.html()}</div></section>`; }).join('');
  }
  holdBind(page); dsUpdate(true);
}
function dsUpdate(force) {
  const d = $('#dsp'); if (!d || !DS.open) return;
  measureRates();
  $$('[data-dl]', d).forEach(el => { const k = el.dataset.dl; let v; if (DLH[k]) { v = DLH[k](); if (el._h !== v) { el._h = v; el.innerHTML = v; holdBind(el); } } else if (DL[k]) { v = DL[k](); if (el.textContent !== v) el.textContent = v; } });
  $$('[data-dlw]', d).forEach(el => { const k = el.dataset.dlw, v = T.vehicle; const w = k === 'pct' ? Coverage.stats().pct : k === 'load' ? (v && v.engineLoad != null ? v.engineLoad * 100 : 0) : k === 'fuel' ? (v && v.fuel != null ? v.fuel * 100 : 0) : 0; el.style.width = clamp(w, 0, 100) + '%'; });
  $$('[data-dlh]', d).forEach(el => { const f = el.dataset.dlh === 'tank' ? workFill() : grainFill(); el.style.height = f ? clamp(f.level / f.cap * 100, 0, 100) + '%' : '0'; });
  const dx = $('#dx'); if (dx) { dx.textContent = DL.xte(); dx.parentElement.classList.toggle('warn', Math.abs(G.xte) > 0.15 && !!G.pattern); }
  const leds = $('#dsLeds'); if (leds) { const x = G.pattern ? G.xte * 100 : 0, n = Math.min(4, Math.round(Math.abs(x) / 5)); [...leds.children].forEach((e, i) => { const k = i - 4; e.className = k === 0 ? 'c' : (Math.sign(k) === -Math.sign(x) && Math.abs(k) <= n ? (Math.abs(k) > 2 ? 'r' : 'y') : ''); }); }
  $('#dClock').textContent = DL.time();
  const live = T.live, sim = S.source === 'sim'; $('#dSigT').textContent = sim ? 'SIM' : live ? (T.latency < 250 ? 'RTK' : 'LENTO') : 'SEM SINAL';
  $$('#dSig i').forEach((e, i) => e.classList.toggle('on', live && i < (T.latency < 120 ? 4 : T.latency < 250 ? 3 : 2)));
  $('#dCloud').classList.toggle('bad', !live); $('#dSync').textContent = Sync.mirror ? 'ESPELHO' : (Sync.chan || Link.hello ? 'PRINCIPAL' : '');
  const n = Diag.run().filter(x => x.sev !== 'info').length, b = $('#dBellN'); b.textContent = n; b.classList.toggle('hidden', !n);
  updateBar(); updateCtls();
}
function dsDraw(dt) { if (!DS.open) return; $$('#dPage canvas[data-canvas]').forEach(c => { const id = c.closest('[data-mod]').dataset.mod; const M = MODS[id]; if (M && M.draw && c.offsetParent) M.draw(c, dt); }); }

/* ------------------------------ menu de aplicações ------------------------------ */
const DMENU = {
  maq: { name: 'Configurações da máquina', items: [['cal', 'cal', 'Calibrações'], ['ctl', 'setup', 'Controles'], ['motor', 'engine', 'Motor e transmissão'], ['impl', 'fold', 'Implemento'], ['luz', 'light', 'Iluminação'], ['trac', 'steer', 'Tração e pneus'], ['head', 'head', 'Cabeceira'], ['harv', 'seed', 'Colheita'], ['manut', 'wrench', 'Manutenção']] },
  app: { name: 'Aplicações', items: [['guia', 'guide', 'Orientação'], ['linhas', 'swap', 'Linhas'], ['plan', 'plan', 'Planejamento'], ['auto', 'auto', 'Automação'], ['talhoes', 'fields', 'Talhões'], ['central', 'fleet', 'Central'], ['rel', 'report', 'Relatórios'], ['diag', 'diag', 'Diagnóstico'], ['px', 'radio', 'Rádio PX'], ['ai', 'chat', 'Assistente']] },
  sis: { name: 'Sistema', items: [['paginas', 'pages', 'Páginas de trabalho'], ['tema', 'palette', 'Tema da tela'], ['tela', 'screen', 'Esta tela'], ['conn', 'link', 'Conexão'], ['sair', 'exit', 'Sair do monitor']] }
};
function dsMenuHTML() {
  const tab = DMENU[DS.menuTab] || DMENU.maq;
  return `<nav class="d-mtabs">${Object.entries(DMENU).map(([k, m]) => `<button data-mt="${k}" class="${k === DS.menuTab ? 'on' : ''}">${m.name}</button>`).join('')}</nav><div class="d-mgrid">${tab.items.map(([k, ic, l]) => `<button class="d-mi" data-mi="${k}"><span>${dsv(ic)}</span><b>${l}</b></button>`).join('')}</div>`;
}
function dsSheet(title, html, mount) { return sheet(title, `<div class="dsp-sheet t-${dTheme()}">${html}</div>`, (el, close, bg) => { bg.classList.add('dsp-sheetbg'); if (mount) mount(el, close); }); }
function dsMenuItem(k) {
  const v = T.vehicle;
  switch (k) {
    case 'cal': return dsSheet('Calibrações', dFields(['offsetStep', 'offset', 'effWidthPct', 'overlapTol', 'turnRadius', 'lookahead', 'sensitivity']), el => bindSettings(el));
    case 'ctl': return dsSheet('Controles da máquina', v ? cpTiles(v, 'vehicle') + T.impls.map(i => `<div class="grp">${esc(i.name)}</div>${cpTiles(i, i.id) || '<small>Sem comandos</small>'}`).join('') : 'Sem máquina', el => { holdBind(el); updateCtls(); });
    case 'motor': return dsGo('trator'); case 'impl': return dsGo('implemento'); case 'harv': return dsGo('colheita'); case 'guia': return dsGo('orientacao');
    case 'luz': return dsSheet('Iluminação', v ? cpTiles(v, 'vehicle', ['lights', 'beacon', 'turn', 'horn']) : '', el => { holdBind(el); updateCtls(); });
    case 'trac': return dsSheet('Tração e pneus', DLH.tracao(), el => { holdBind(el); updateCtls(); el.addEventListener('click', e => { const t = e.target.closest('[data-tire]'); if (t) Remote.send('vehicle', 'tireMode', t.dataset.tire, 'Pneus'); }); });
    case 'head': return dsSheet('Cabeceira', dFields(['headlandPasses', 'headlandOrder', 'turnStyle', 'turnSpeed', 'autoSpeed', 'headlandAssist', 'autoLift']) + `<button class="btn blk" data-go="ops/auto" id="dAutoGo">Editar sequência de cabeceira</button>`, (el, close) => { bindSettings(el); $('#dAutoGo', el).onclick = () => { close(); dsClose('ops', 'auto'); }; });
    case 'manut': return openEquip('vehicle');
    case 'linhas': return dsLines(); case 'diag': return dsAlertsSheet(true);
    case 'plan': return dsClose('ops', 'plan'); case 'auto': return dsClose('ops', 'auto'); case 'talhoes': return dsClose('ops', 'fields'); case 'central': return dsClose('ops', 'central'); case 'rel': return dsClose('ops', 'reports');
    case 'px': return dsClose('radio', 'px'); case 'ai': return dsClose('radio', 'ai'); case 'conn': return dsClose('menu', 'conn');
    case 'paginas': return dsPagesSheet(); case 'tema': return dsTheme(); case 'tela': return dsSetup(); case 'sair': return dsClose('gps');
  }
}
function dsLines() {
  const lib = Store.get('lines_' + G.fieldKey(), []), cur = JSON.stringify(G.pattern);
  dsSheet('Trocar linha', `${lib.map((l, i) => `<button class="eq" data-ln="${i}" style="margin-bottom:6px"><span class="tx"><b>${esc(l.name)}</b><small>${PATTERNS[l.p.type]}${l.p.h != null ? ' · ' + fmt(compass(l.p.h), 1) + '°' : ''} · ${new Date(l.at).toLocaleString('pt-BR')}</small></span>${JSON.stringify(l.p) === cur ? '<span class="tag w">ativa</span>' : ''}</button>`).join('') || '<div class="empty">Nenhuma linha salva neste talhão.</div>'}
    <div class="row" style="margin-top:10px"><button class="btn w" id="lnQ">Linha rápida no rumo atual</button><button class="btn" id="lnL">Pelo maior lado</button><button class="btn" id="lnC">Contorno</button></div>`, (el, close) => {
    $$('[data-ln]', el).forEach(b => b.onclick = () => { const l = lib[+b.dataset.ln]; G.setPattern(l.p, l.name); close(); });
    $('#lnQ', el).onclick = () => { dsAct('quick'); close(); }; $('#lnL', el).onclick = () => { G.abFromLongestEdge(); close(); }; $('#lnC', el).onclick = () => { G.contourFromBoundary(); close(); };
  });
}
function dsAlertsSheet(diag) {
  const d = Diag.run();
  dsSheet(diag ? 'Diagnóstico' : 'Avisos', `${d.map(x => `<div class="diag ${x.sev}"><b>${esc(x.title)}</b><span class="tag ${x.source === 'telemetria' ? 'w' : 'dash'}">${x.source === 'telemetria' ? 'confirmado pela telemetria' : 'estimativa'}</span><p>${esc(x.cause)}</p><p>${esc(x.fix)}</p></div>`).join('') || '<div class="empty">Nenhum problema.</div>'}<div class="grp">Últimos avisos</div>${Alerts.list.slice(0, 12).map(a => `<div class="kv"><span>${new Date(a.ts).toLocaleTimeString('pt-BR').slice(0, 5)}</span><span>${esc(a.text)}</span></div>`).join('')}`);
}
function dsTheme() {
  const th = [['verde', 'Cabine — dia'], ['escuro', 'Cabine — noite'], ['mono', 'ONOOBI monocromático']], cur = dTheme();
  dsSheet('Tema da tela', `<div class="chips">${th.map(([k, l]) => `<button class="chip ${cur === k ? 'on' : ''}" data-th="${k}">${l}</button>`).join('')}</div><div class="note">As cores valem para o app inteiro: mapas, painel e monitor.</div><div class="grp">Velocidades predefinidas (A, B, C)</div><div class="row">${(S.cruisePresets || []).map((p, i) => `<input type="number" step="0.1" min="1" max="50" data-pr="${i}" value="${p}" style="width:100px">`).join('')}</div>`, (el, close) => {
    $$('[data-th]', el).forEach(b => b.onclick = () => { const k = b.dataset.th; if (k === 'mono') S.appTheme = 'mono'; else { S.appTheme = 'cabine'; S.dispTheme = k; } saveSettings(); applyTheme(); close(); dsRender(); });
    $$('[data-pr]', el).forEach(i => i.onchange = () => { S.cruisePresets[+i.dataset.pr] = clamp(+i.value || 1, 1, 50); saveSettings(); dsRender(); });
  });
}
function dsSetup() {
  const pg = dsPage(), url = location.origin + location.pathname;
  dsSheet('Esta tela', `<div class="kv"><span>Função desta tela</span><span><b>${Sync.mirror ? 'Espelho' : 'Principal'}</b></span></div>
    <div class="field"><label>Preferência</label><select id="srole"><option value="auto" ${S.screenRole === 'auto' ? 'selected' : ''}>Automática (a primeira aberta é a principal)</option><option value="principal" ${S.screenRole === 'principal' ? 'selected' : ''}>Sempre principal</option><option value="espelho" ${S.screenRole === 'espelho' ? 'selected' : ''}>Sempre espelho</option></select><small>Só a principal pilota, roda as automações e fala no rádio. As telas espelho mostram tudo em tempo real e mandam os comandos para ela.</small></div>
    <div class="grp">Abrir outra página em outra tela</div><div class="note">${S.source === 'sim' ? 'No simulador, as telas extras são abas ou janelas deste mesmo navegador.' : 'Em outro celular/tablet pareado nesta ponte, abra um destes endereços:'}</div>
    ${DS.pages.map(p => `<div class="kv"><span>${esc(p.name)}</span><span><code>#monitor-${esc(p.id)}</code> <button class="btn sm" data-cp="${esc(url + '#monitor-' + p.id)}">Copiar</button></span></div>`).join('')}
    <div class="grp">Página desta tela</div><div class="chips">${DS.pages.map(p => `<button class="chip ${p.id === pg.id ? 'on' : ''}" data-pgo="${p.id}">${esc(p.name)}</button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn" id="sExit">Sair do monitor</button></div>`, (el, close) => {
    $('#srole', el).onchange = e => { S.screenRole = e.target.value; saveSettings(); if (S.source === 'sim') Sync.elect(true); else if (S.screenRole !== 'espelho') Sync.onHello(); else Link.api('/api/role', { release: true }).catch(() => {}); setTimeout(() => { close(); dsSetup(); }, 300); };
    $$('[data-cp]', el).forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.cp).then(() => toast('Endereço copiado'), () => toast(b.dataset.cp, 'info', 8000)); });
    $$('[data-pgo]', el).forEach(b => b.onclick = () => { close(); dsGo(b.dataset.pgo); }); $('#sExit', el).onclick = () => { close(); dsClose('gps'); };
  });
}
/* ------------------------------ editor de páginas ------------------------------ */
function dsPagesSheet() {
  dsSheet('Páginas de trabalho', `${DS.pages.map((p, i) => `<div class="eq" style="margin-bottom:6px"><span class="tx"><b>${esc(p.name)}</b><small>${p.layout === 'menu' ? 'Menu de aplicações' : LAYOUTS[p.layout].name + ' · ' + p.mods.map(m => MODS[m] ? MODS[m].name : m).join(', ')}</small></span><button class="btn sm w" data-pg="${p.id}">Abrir</button>${p.layout !== 'menu' ? `<button class="btn sm" data-ed="${i}">Editar</button>` : ''}</div>`).join('')}
    <div class="row" style="margin-top:10px"><button class="btn w" id="pgNew">+ Nova página</button><button class="btn" id="pgReset">Restaurar páginas padrão</button></div>`, (el, close) => {
    $$('[data-pg]', el).forEach(b => b.onclick = () => { close(); dsGo(b.dataset.pg); });
    $$('[data-ed]', el).forEach(b => b.onclick = () => { close(); dsEditPage(+b.dataset.ed); });
    $('#pgNew', el).onclick = () => { DS.pages.splice(DS.pages.length - 1, 0, { id: 'p' + Date.now().toString(36), name: 'Minha página', layout: 'quad', mods: ['guia', 'velocidade', 'contadores', 'comandos'] }); savePages(); close(); dsEditPage(DS.pages.length - 2); };
    $('#pgReset', el).onclick = () => confirmUI('Restaurar as páginas padrão? As páginas personalizadas serão apagadas.', () => { DS.pages = DEFAULT_PAGES.map(p => Object.assign({}, p, { mods: p.mods.slice() })); savePages(); close(); dsRender(); });
  });
}
function dsEditPage(i) {
  const p = DS.pages[i];
  const draw = () => { const L = LAYOUTS[p.layout]; return `<div class="field"><label>Nome</label><input type="text" id="peName" value="${esc(p.name)}"></div><div class="field"><label>Disposição</label><select id="peLay">${Object.entries(LAYOUTS).map(([k, l]) => `<option value="${k}" ${k === p.layout ? 'selected' : ''}>${l.name}</option>`).join('')}</select></div>
    <div class="d-prev" style="grid-template-areas:${L.css}">${L.areas.map((a, j) => `<div style="grid-area:${a}"><select data-slot="${j}">${Object.entries(MODS).map(([k, m]) => `<option value="${k}" ${(p.mods[j] || 'contadores') === k ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn w" id="peSave">Salvar e abrir</button>${!DEFAULT_PAGES.some(d => d.id === p.id) ? '<button class="btn" id="peDel">Excluir página</button>' : ''}</div>`; };
  dsSheet('Editar página', `<div id="peBox">${draw()}</div>`, (el, close) => {
    const bind = () => {
      $('#peLay', el).onchange = e => { p.layout = e.target.value; $('#peBox', el).innerHTML = draw(); bind(); };
      $$('[data-slot]', el).forEach(s => s.onchange = () => { p.mods[+s.dataset.slot] = s.value; });
      $('#peName', el).onchange = e => p.name = e.target.value || 'Página';
      $('#peSave', el).onclick = () => { p.mods = p.mods.slice(0, LAYOUTS[p.layout].areas.length); while (p.mods.length < LAYOUTS[p.layout].areas.length) p.mods.push('contadores'); savePages(); close(); dsGo(p.id); };
      if ($('#peDel', el)) $('#peDel', el).onclick = () => { DS.pages.splice(i, 1); savePages(); close(); dsGo(DS.pages[0].id); };
    }; bind();
  });
}
/* ------------------------------ integração com o app ------------------------------ */
function dsBoot() {
  const top = $('.top'), b = document.createElement('button'); b.className = 'ibtn'; b.id = 'dspBtn'; b.setAttribute('aria-label', 'Modo monitor de cabine'); b.innerHTML = dsv('screen'); top.insertBefore(b, $('#bellBtn')); b.onclick = () => dsOpen();
  SUBS.menu.unshift(['monitor', 'Monitor de cabine']); buildNav();
  RENDER.menu.monitor = el => { el.innerHTML = `<div class="card"><h3>Monitor de cabine</h3><p class="mut">Transforma esta tela no monitor do equipamento: páginas de trabalho com módulos, barra de atalhos e menu de aplicações. Abra em vários aparelhos (ou janelas) e escolha uma página em cada um.</p>
    <div class="cards c2">${DS.pages.map(p => `<button class="eq" data-open="${p.id}"><span class="tx"><b>${esc(p.name)}</b><small>#monitor-${esc(p.id)}</small></span><span>›</span></button>`).join('')}</div><div class="row" style="margin-top:10px"><button class="btn w" id="mOpen">Abrir monitor</button></div></div>`;
    $$('[data-open]', el).forEach(x => x.onclick = () => dsOpen(x.dataset.open)); $('#mOpen', el).onclick = () => dsOpen(); };
  const h = (location.hash || '').match(/^#monitor-([\w-]+)/); if (h) dsOpen(h[1]); else if (Store.get('dispOpen', false)) dsOpen();
  window.addEventListener('hashchange', () => { const m = (location.hash || '').match(/^#monitor-([\w-]+)/); if (m && m[1] !== DS.page) dsOpen(m[1]); });
  Bus.on('equipment', () => DS.open && dsRender()); Bus.on('role', () => DS.open && dsUpdate());
  let lt = now(), acc = 0; const loop = () => { const t = now(), dt = Math.min(0.1, t - lt); lt = t; acc += dt; try { dsDraw(dt); if (acc > 0.25) { acc = 0; dsUpdate(); } } catch (e) { Diag.appError(e); } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
