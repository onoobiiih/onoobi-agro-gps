/* =====================================================================
   Interface v2 — 5 áreas (GPS · Máquina · Operações · Rádio · Menu)
   Valores vivos usam data-live; comandos usam data-ctl e só mostram
   "ligado" quando a telemetria confirma.
   ===================================================================== */
const IC = {
  gps: '<path d="M12 2l7 19-7-4-7 4z"/>', maq: '<path d="M3 17h18M6 17a3 3 0 1 0 0 .01M18 17a2 2 0 1 0 0 .01M5 14V9h7l2 5M12 9V5h4l2 4"/>', ops: '<path d="M4 4h16v16H4zM4 10h16M10 10v10"/>',
  radio: '<path d="M7 3l7 4M5 7h14v14H5zM9 12h6M9 16h6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  power: '<path d="M12 2v10M6.3 6.3a8 8 0 1 0 11.4 0"/>', light: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>', beam: '<path d="M3 8h6l4-3v14l-4-3H3zM16 8l5-2M16 12h6M16 16l5 2"/>',
  beacon: '<path d="M8 18h8M9 18V11a3 3 0 0 1 6 0v7M12 3v2M5 7l1.5 1.5M19 7l-1.5 1.5"/>', left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>', hazard: '<path d="M12 3l9 16H3zM12 10v4M12 17v.01"/>',
  horn: '<path d="M3 10v4h4l6 5V5L7 10zM17 8a5 5 0 0 1 0 8"/>', cruise: '<path d="M12 21a9 9 0 1 1 9-9M12 12l5-3"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  on: '<path d="M5 12h14M12 5v14"/>', fold: '<path d="M4 18L12 6l8 12"/>', cover: '<path d="M4 14h16M6 14l2-6h8l2 6M4 18h16"/>', pipe: '<path d="M4 18h6l8-10"/>', drop: '<path d="M12 3s6 6 6 11a6 6 0 0 1-12 0c0-5 6-11 6-11z"/>',
  diff: '<path d="M5 12h14M8 7l-3 5 3 5M16 7l3 5-3 5"/>', wd: '<path d="M6 6h3v4H6zM15 6h3v4h-3zM6 14h3v4H6zM15 14h3v4h-3zM9 8h6M9 16h6M12 8v8"/>', sec: '<path d="M3 12h18M7 9v6M12 9v6M17 9v6"/>',
  stop: '<path d="M6 6h12v12H6z"/>', grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7 6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.5-1.5L8 13"/>', wheel: '<path d="M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M3.5 10l5.6 1M14.9 11l5.6-1M12 15v6"/>', plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>', wheat: '<path d="M12 21V8M12 8c-3 0-4-3-4-5 2 0 4 1 4 5zM12 8c3 0 4-3 4-5-2 0-4 1-4 5zM12 13c-3 0-4-3-4-5 2 0 4 1 4 5zM12 13c3 0 4-3 4-5-2 0-4 1-4 5z"/>', doc: '<path d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4"/>', lock: '<path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/>', tire: '<path d="M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0"/>', sun: '<path d="M12 8a4 4 0 1 0 .01 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', slip: '<path d="M4 18c4 0 4-4 8-4s4 4 8 4M6 6h12l-2 6H8z"/>', pilot: '<path d="M12 3a9 9 0 1 0 .01 0M12 8v4l3 2"/>', cam: '<path d="M4 7h4l2-3h4l2 3h4v12H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>'
};
const svg = (k, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24">${IC[k] || ''}</svg>`;
const AREAS = [['gps', 'GPS'], ['maq', 'Máquina'], ['ops', 'Operações'], ['radio', 'Rádio'], ['menu', 'Menu']];
const AREAS_EN = { gps: 'GPS', maq: 'Machine', ops: 'Operations', radio: 'Radio', menu: 'Menu' };
const SUBS = {
  maq: [['mine', 'Minha máquina'], ['console', 'Painel de comando'], ['twin', 'Gêmeo digital']],
  ops: [['service', 'Operação'], ['plan', 'Planejamento'], ['auto', 'Automação'], ['fields', 'Talhões'], ['central', 'Central'], ['reports', 'Relatórios'], ['diag', 'Diagnóstico']],
  radio: [['px', 'Rádio PX'], ['ai', 'Assistente']],
  menu: [['conn', 'Conexão'], ['lib', 'Biblioteca'], ['settings', 'Configurações'], ['ann', 'Avisos do rádio'], ['train', 'Treinamento'], ['log', 'Registro']]
};
const UI = { area: 'gps', sub: { maq: 'mine', ops: 'service', radio: 'px', menu: 'conn' }, panel: null, view3d: false, gps: { zoom: 3.2 }, draw: null };

/* ------------------------------- configurações ------------------------------- */
const SCHEMA = {
  source: { label: 'Fonte de dados', type: 'select', options: [['sim', 'Simulador interno (demonstração e treino)'], ['bridge', 'Farming Simulator 25 (serviço no PC)']], after: () => { Store.set('srcChosen', true); Link.start(); render(); } },
  bridgeUrl: { label: 'Endereço do serviço no PC', type: 'text', help: 'Vazio = mesmo endereço desta página (abra http://IP-DO-PC:8770 no celular).', after: () => { if (S.source === 'bridge') Link.start(); } },
  telemetryHz: { label: 'Frequência de comando do piloto', type: 'range', min: 2, max: 20, step: 1, unit: 'Hz' },
  operator: { label: 'Nome do operador', type: 'text', help: 'Aparece no rádio PX e na central.' },
  lookahead: { label: 'Precisão de linha (antecipação)', type: 'range', min: 2, max: 14, step: 0.5, unit: 'm', help: 'Menor = correção mais firme.' },
  sensitivity: { label: 'Sensibilidade de correção', type: 'range', min: 0.4, max: 2, step: 0.05, unit: '×' },
  turnStyle: { label: 'Modo de manobra', type: 'select', options: [['bulb', 'Bulbo (U)'], ['omega', 'Ômega (raio grande)']] },
  turnRadius: { label: 'Raio de manobra', type: 'range', min: 0, max: 20, step: 0.5, unit: 'm', help: '0 = padrão do tipo de implemento.', after: () => { deriveWorkTool(); G.cache.clear(); } },
  pilotMode: { label: 'Modo do piloto', type: 'select', options: Object.entries(PILOT_MODES).map(([k, v]) => [k, v.name]), after: () => Bus.emit('pilot') },
  showOverlap: { label: 'Destacar sobreposição (trama clara)', type: 'toggle', after: () => Coverage.refreshAll() },
  showGaps: { label: 'Destacar falhas (listras)', type: 'toggle', after: () => Coverage.refreshAll() },
  mapUp: { label: 'Orientação do mapa', type: 'select', options: [['heading', 'Rumo para cima'], ['north', 'Norte para cima']] },
  night: { label: 'Modo noturno (reduz brilho)', type: 'toggle', after: () => document.body.classList.toggle('night', S.night) },
  sounds: { label: 'Sons de interface', type: 'toggle' }, alarms: { label: 'Alarmes', type: 'toggle' }, vibration: { label: 'Vibração', type: 'toggle' },
  pxSystem: { label: 'Avisos automáticos no rádio', type: 'toggle' }, pxVoice: { label: 'Voz do assistente', type: 'toggle' }, radioFx: { label: 'Efeito sonoro de rádio', type: 'toggle' },
  lang: { label: 'Idioma dos menus', type: 'select', options: [['pt', 'Português (BR)'], ['en', 'English (navegação)']], after: () => buildNav() },
  units: { label: 'Unidades', type: 'select', options: [['metric', 'Métrico (km/h, ha, m, L)']] },
  effWidthPct: { label: 'Largura efetiva', type: 'range', min: 80, max: 105, step: 1, unit: '%', after: () => G.recalc() },
  overlapTol: { label: 'Tolerância de sobreposição', type: 'range', min: 0, max: 0.6, step: 0.02, unit: 'cm', after: () => G.recalc() },
  offset: { label: 'Offset lateral', type: 'range', min: -2, max: 2, step: 0.01, unit: 'cm', after: () => G.cache.clear() },
  offsetStep: { label: 'Passo do ajuste fino', type: 'select', options: [['0.01', '1 cm'], ['0.02', '2 cm'], ['0.05', '5 cm'], ['0.1', '10 cm']], num: true },
  safety: { label: 'Margem de segurança na borda', type: 'range', min: 0, max: 5, step: 0.5, unit: 'm', after: () => G.recalc() },
  headlandPasses: { label: 'Passadas de cabeceira', type: 'range', min: 0, max: 4, step: 1, unit: '', after: () => G.recalc() },
  headlandOrder: { label: 'Cabeceira / bordadura', type: 'select', options: [['after', 'Depois das linhas'], ['before', 'Antes das linhas']] },
  workSide: { label: 'Sentido do trabalho', type: 'select', options: [['1', 'Avançar para a esquerda'], ['-1', 'Avançar para a direita']], num: true },
  firstPass: { label: 'Primeira passada', type: 'select', options: [['atual', 'Linha mais próxima da máquina'], ['inicio', 'Primeira linha de um lado do talhão'], ['fim', 'Última linha do outro lado']] },
  autoLift: { label: 'Levantar/abaixar automático', type: 'toggle', help: 'Abaixa ao entrar na área útil e levanta ao sair.' },
  sectionControl: { label: 'Controle de seções', type: 'toggle', help: 'Desliga seções sobre área já trabalhada, exclusões e fora do talhão.' },
  autoSpeed: { label: 'Reduzir velocidade na cabeceira', type: 'toggle' }, headlandAssist: { label: 'Assistente de cabeceira', type: 'toggle' },
  workSpeed: { label: 'Velocidade de trabalho', type: 'range', min: 0, max: 30, step: 0.5, unit: 'km/h', help: '0 = referência do tipo de operação.', after: () => deriveWorkTool() },
  turnSpeed: { label: 'Velocidade de manobra', type: 'range', min: 2, max: 15, step: 0.5, unit: 'km/h' },
  appTheme: { label: 'Cores do app', type: 'select', options: [['cabine', 'Cabine (verde, como os monitores agrícolas)'], ['mono', 'ONOOBI monocromático']], help: 'Vale para o app inteiro, mapas e monitor de cabine.', after: () => { applyTheme(); render(); if (typeof dsRender === 'function' && DS.open) dsRender(); } },
  consoleAccent: { label: 'Destaques coloridos no painel de comando (verde e laranja)', type: 'toggle', help: 'Desligado = painel monocromático como o resto do app.', after: () => render() },
  speedLimit: { label: 'Limite de velocidade do piloto', type: 'range', min: 0, max: 40, step: 1, unit: 'km/h', help: '0 = sem limite.' }
};
function fmtSet(key, v) { const d = SCHEMA[key]; if (d.unit === 'cm') return fmt(v * 100, 0) + ' cm'; if (key === 'turnRadius' && !v) return 'padrão'; if (key === 'workSpeed' && !v) return 'referência'; if (key === 'speedLimit' && !v) return 'sem limite'; return (d.step < 1 ? fmt(v, d.step < 0.1 ? 2 : 1) : v) + (d.unit ? ' ' + d.unit : ''); }
function fieldHTML(key) {
  const d = SCHEMA[key], v = S[key];
  if (d.type === 'toggle') return `<div class="trow"><div>${d.label}${d.help ? `<small>${d.help}</small>` : ''}</div><label class="tg"><input type="checkbox" data-s="${key}" ${v ? 'checked' : ''}><span></span></label></div>`;
  if (d.type === 'select') return `<div class="field"><label>${d.label}</label><select data-s="${key}">${d.options.map(([k, l]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${l}</option>`).join('')}</select>${d.help ? `<small>${d.help}</small>` : ''}</div>`;
  if (d.type === 'text') return `<div class="field"><label>${d.label}</label><input type="text" data-s="${key}" value="${esc(v)}">${d.help ? `<small>${d.help}</small>` : ''}</div>`;
  return `<div class="field"><label>${d.label}<output>${fmtSet(key, v)}</output></label><input type="range" data-s="${key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}">${d.help ? `<small>${d.help}</small>` : ''}</div>`;
}
const fields = keys => keys.map(fieldHTML).join('');
function bindSettings(root) {
  $$('[data-s]', root).forEach(el => {
    if (el._b) return; el._b = 1; const key = el.dataset.s, d = SCHEMA[key];
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      let v = el.type === 'checkbox' ? el.checked : el.value; if (el.type === 'range' || d.num) v = parseFloat(v);
      S[key] = v; saveSettings(); syncSettingsUI(key); if (d.after) d.after(); if (el.type !== 'range') Snd.click();
    });
  });
}
function syncSettingsUI(only) {
  $$('[data-s]').forEach(el => { const key = el.dataset.s, v = S[key]; if (el.type === 'checkbox') el.checked = !!v; else if (el !== document.activeElement) el.value = v; const o = el.closest('.field') && el.closest('.field').querySelector('output'); if (o) o.textContent = fmtSet(key, v); });
}

/* ------------------------------- navegação ------------------------------- */
function buildNav() {
  const h = AREAS.map(([id, l]) => `<button class="nav ${UI.area === id ? 'on' : ''}" data-area="${id}">${svg(id)}<span>${S.lang === 'en' ? AREAS_EN[id] : l}</span></button>`).join('');
  $('#rail').innerHTML = h; $('#tabs').innerHTML = h;
  $$('.subnav').forEach(n => { const a = n.dataset.area; n.innerHTML = SUBS[a].map(([id, l]) => `<button data-sub="${id}" class="${UI.sub[a] === id ? 'on' : ''}">${l}</button>`).join(''); });
}
function go(area, sub) {
  if (sub) UI.sub[area] = sub; UI.area = area; Snd.click();
  $$('.area').forEach(a => a.classList.toggle('on', a.id === 'a-' + area)); $$('.nav').forEach(b => b.classList.toggle('on', b.dataset.area === area));
  $$(`.subnav[data-area="${area}"] button`).forEach(b => b.classList.toggle('on', b.dataset.sub === UI.sub[area]));
  render(); Bus.emit('page', area);
}
document.addEventListener('click', e => {
  const n = e.target.closest('.nav'); if (n) return go(n.dataset.area);
  const s = e.target.closest('.subnav[data-area] button'); if (s) return go(s.closest('.subnav').dataset.area, s.dataset.sub);
  const k = e.target.closest('[data-ctl]'); if (k && !k.dataset.hold) return ctlClick(k);
  if (e.target.closest('.cp-tile[data-ctl]')) return;
  const g = e.target.closest('[data-go]'); if (g) { const [a, b] = g.dataset.go.split('/'); return go(a, b); }
  const eq = e.target.closest('[data-equip]'); if (eq) return openEquip(eq.dataset.equip);
});
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
function sizeCanvas(c) { const r = c.getBoundingClientRect(), d = DPR(), w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [w, h]; }

/* ------------------------------- comandos (data-ctl) ------------------------------- */
const LBITS = { 'light.road': 0, 'light.workBack': 1, 'light.workFront': 2, 'light.highBeam': 3 };
function ctlDefs(o, target) {
  const v = target === 'vehicle', d = [];
  const add = (cap, action, param, label, icon, state) => { if (Remote.has(o, cap)) d.push({ cap, action, param, label, icon, state }); };
  if (v) {
    add('engine', 'engine', null, 'Motor', 'power', () => o.engineOn ? 'Ligado' : (o.starting ? 'Partida…' : 'Desligado'));
    add('light.road', 'lights', 0, 'Farol de estrada', 'light'); add('light.workFront', 'lights', 2, 'Trabalho dianteiro', 'beam'); add('light.workBack', 'lights', 1, 'Trabalho traseiro', 'beam'); add('light.highBeam', 'lights', 3, 'Farol alto', 'light');
    add('beacon', 'beacon', null, 'Giroflex', 'beacon'); add('turnLights', 'turn', 1, 'Seta esquerda', 'left'); add('turnLights', 'turn', 2, 'Seta direita', 'right'); add('turnLights', 'turn', 3, 'Pisca-alerta', 'hazard');
    add('horn', 'horn', null, 'Buzina (segure)', 'horn'); add('cruise', 'cruise', null, 'Controle de velocidade', 'cruise'); add('fourWD', 'fourWD', null, '4x4', 'wd'); add('diffFront', 'diffFront', null, 'Bloqueio dianteiro', 'diff'); add('diffRear', 'diffRear', null, 'Bloqueio traseiro', 'diff');
  }
  add('lower', 'lower', null, 'Abaixar / levantar', 'down'); add('turnOn', 'turnOn', null, v ? 'Trilha / sistema' : 'Ligar (com TDP)', 'on'); add('fold', 'fold', null, 'Desdobrar / dobrar', 'fold');
  add('cover', 'cover', null, 'Tampas', 'cover'); add('pipe', 'pipe', null, 'Tubo de descarga', 'pipe'); add('discharge', 'discharge', null, 'Descarga', 'drop');
  return d;
}
function ctlOn(o, action, param) {
  switch (action) {
    case 'engine': return !!o.engineOn; case 'lights': return !!((o.lights | 0) & (1 << param)); case 'beacon': return !!o.beacon; case 'turn': return (o.turn | 0) === param;
    case 'horn': return !!o.horn; case 'fourWD': return !!o.fourWD; case 'diffFront': return !!o.diffFront; case 'diffRear': return !!o.diffRear; case 'cruise': return !!(o.cruise && o.cruise.state); case 'lower': return !!o.lowered; case 'turnOn': return !!o.turnedOn;
    case 'fold': return !!(o.fold && o.fold.unfolded); case 'cover': return !!(o.cover && o.cover.open); case 'pipe': return !!(o.pipe && o.pipe.extended); case 'discharge': return !!o.discharge;
  }
  return false;
}
function ctlKeysHTML(o, target) {
  const defs = ctlDefs(o, target); if (!defs.length) return '<div class="empty">Este equipamento não oferece comandos remotos no FS25.</div>';
  return `<div class="ctl">${defs.map(d => `<button class="key" data-ctl="${target}|${d.action}|${d.param == null ? '' : d.param}" ${d.action === 'horn' ? 'data-hold="1"' : ''}>${svg(d.icon)}<span>${d.label}</span><small data-ctlst></small></button>`).join('')}</div>`;
}
function unsupportedHTML(o, target) {
  const all = target === 'vehicle' ? ['engine', 'light.road', 'light.workFront', 'light.workBack', 'light.highBeam', 'beacon', 'turnLights', 'horn', 'cruise', 'fourWD', 'diffFront', 'diffRear', 'tirePressure'] : ['lower', 'turnOn', 'fold', 'cover', 'pipe', 'discharge', 'sections'];
  const miss = all.filter(c => !Remote.has(o, c)).map(c => CAP_NAMES[c]);
  const extra = target === 'vehicle' ? [] : ['Tomada de força separada (no FS25 é acionada por “Ligar”)', 'Profundidade e largura variável (não expostas pela API do jogo para este equipamento)', 'Funções hidráulicas avulsas'];
  return miss.length || extra.length ? `<details class="card" style="margin-top:10px;background:var(--k)"><summary>Não disponível neste equipamento</summary>${[...miss, ...extra].map(m => `<div class="kv"><span>${esc(m)}</span><span class="mut">indisponível</span></div>`).join('')}</details>` : '';
}
function findObj(target) { return target === 'vehicle' ? T.vehicle : T.impls.find(i => String(i.id) === String(target)); }
function ctlClick(k) {
  const [target, action, p] = k.dataset.ctl.split('|'), o = findObj(target), param = p === '' ? null : +p; if (!o) return toast('Equipamento não está mais acoplado', 'warn');
  const tgt = target === 'vehicle' ? 'vehicle' : o.id, cur = ctlOn(o, action, param); let value, label = (k.querySelector('.t small') || k.querySelector('span')).textContent;
  if (action === 'lights') value = cur ? (o.lights & ~(1 << param)) : ((o.lights | 0) | (1 << param));
  else if (action === 'turn') value = cur ? 0 : param;
  else if (action === 'cruise') value = { state: cur ? 0 : 1, speed: (o.cruise && o.cruise.speed) || 10 };
  else if (action === 'engine' && cur) return confirmUI('Desligar o motor interrompe a operação. Confirmar?', () => Remote.send(tgt, 'engine', false, label));
  else value = !cur;
  Snd.click(); vibrate(15); Remote.send(tgt, action, value, label);
}
function holdBind(root) {
  $$('[data-hold]', root).forEach(el => { if (el._h) return; el._h = 1; const [target, action] = el.dataset.ctl.split('|'), tgt = target === 'vehicle' ? 'vehicle' : +target;
    el.addEventListener('pointerdown', e => { e.preventDefault(); Remote.send(tgt, action, true, 'Buzina'); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => Remote.send(tgt, action, false, 'Buzina'))); });
}
function updateCtls() {
  $$('[data-ctl]').forEach(k => {
    if (!k.offsetParent) return; const [target, action, p] = k.dataset.ctl.split('|'), o = findObj(target); if (!o) { k.disabled = true; return; }
    const param = p === '' ? null : +p, tgt = target === 'vehicle' ? 'vehicle' : o.id, on = ctlOn(o, action, param), pend = Remote.isPending(tgt, action);
    k.classList.toggle('on', on && !pend); k.classList.toggle('pend', pend);
    const st = k.querySelector('[data-ctlst]'); if (st) st.textContent = pend ? 'aguardando o jogo…' : action === 'engine' ? ctlDefs(o, target)[0].state() : action === 'cruise' ? (on ? `ativo ${fmt(o.cruise.speed, 0)} km/h` : 'desligado') : (on ? 'ligado' : 'desligado');
  });
}

/* ------------------------------- valores vivos ------------------------------- */
const fillOf = (o, re) => (o && o.fillUnits || []).find(f => f.cap > 0 && re.test(f.type));
const pctTxt = f => f ? `${fmt(f.level, 0)} / ${fmt(f.cap, 0)} L (${fmt(f.level / f.cap * 100, 0)}%)` : 'não informado pelo jogo';
const LIVE = {
  spd: () => T.vehicle ? fmt(T.vehicle.speed, 1) + ' km/h' : '—', rec: () => fmt((T.impl.speed || 0) * G.mode().speedF, 0) + ' km/h', rpm: () => T.vehicle ? fmt(T.vehicle.rpm, 0) + ' rpm' : '—',
  fuel: () => T.vehicle && T.vehicle.fuel != null ? fmt(T.vehicle.fuel * 100, 0) + '%' : 'não informado', fuelRate: () => T.vehicle ? fmt(T.vehicle.fuelUsage, 1) + ' L/h' : '—',
  area: () => fmt(Coverage.stats().coveredHa, 2) + ' ha', pct: () => fmt(Coverage.stats().pct, 1) + '%', fieldHa: () => fmt(Coverage.stats().fieldHa, 2) + ' ha',
  ov: () => `${fmt(Coverage.stats().overlapHa, 3)} ha · ${fmt(Coverage.stats().overlapPct, 1)}%`, gaps: () => fmt(Coverage.stats().gapHa * 1e4, 0) + ' m²',
  eta: () => { const st = Coverage.stats(), rate = G.session.workTime > 30 ? st.coveredHa / (G.session.workTime / 3600) : null; if (!rate) return 'aguardando ritmo'; const h = (st.fieldHa - st.coveredHa) / rate; return `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`; },
  secs: () => { const s = T.impl.sectionsOn || []; return s.length ? `${s.filter(Boolean).length} de ${s.length} ativas` : '—'; },
  pilot: () => G.pilot ? `${G.paused ? 'Pausado' : { line: 'Na linha', turn: 'Manobra', contour: 'Bordadura', await: 'Aguardando', done: 'Concluído' }[G.state] || 'Ligado'} · ${G.mode().name}` : 'Desligado',
  line: () => G.pattern ? `${G.lineK} · ${PATTERNS[G.pattern.type]}` : 'nenhuma', xte: () => G.pattern ? fmt(G.xte * 100, 1) + ' cm' : '—',
  seed: () => pctTxt(fillOf(T.impl, /SEED/)), fert: () => pctTxt(fillOf(T.impl, /FERTIL|LIME|MANURE|SLURRY/)), tank: () => pctTxt((T.impl.fillUnits || []).find(f => f.cap > 0 && !/DIESEL|DEF|AIR/.test(f.type))),
  grain: () => pctTxt([T.vehicle, ...T.impls].flatMap(o => (o || {}).fillUnits || []).find(f => f.cap > 0 && /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE|GRAIN|POTATO|SUGAR/.test(f.type))),
  crop: () => T.impl.seedType || ([T.vehicle, ...T.impls].flatMap(o => (o || {}).fillUnits || []).find(f => /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE/.test(f.type)) || {}).title || 'não informado pelo jogo',
  width: () => T.impl.workWidth ? fmt(T.impl.workWidth, 2) + ' m (jogo)' : '—', fuelHa: () => { const st = Coverage.stats(), s = G.session, v = T.vehicle; return v && v.fuelCap && s.fuel0 != null && st.coveredHa > 0.05 ? fmt((s.fuel0 - v.fuel) * v.fuelCap / st.coveredHa, 1) + ' L/ha' : '—'; },
  auto: () => { const p = Auto.active(); return p ? `${p.name}${Auto.run ? ' · executando' : ''}` : 'nenhum perfil'; },
  refill: () => { const f = (T.impl.fillUnits || []).find(x => x.cap > 0 && !/DIESEL|DEF|AIR/.test(x.type)); const r = f && (f.usePerHa || (S.rates || {})[f.type]); if (!f) return '—'; if (!r) return 'informe a taxa'; return `${fmt(f.level / r, 2)} ha restantes`; },
  grainEta: () => { const f = [T.vehicle, ...T.impls].flatMap(o => (o || {}).fillUnits || []).find(x => x.cap > 0 && /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE|GRAIN/.test(x.type)); const r = UI.grainRate; return f && r > 0.5 ? `${fmt((f.cap - f.level) / r / 60, 1)} min (ritmo atual)` : 'aguardando ritmo'; },
  yield: () => UI.yieldLha ? fmt(UI.yieldLha, 0) + ' L/ha (medido)' : 'aguardando dados',
  hours: () => T.vehicle && T.vehicle.hours != null ? fmt(T.vehicle.hours, 1) + ' h' : '—', lat: () => S.source === 'sim' ? 'simulador' : (T.live ? fmt(T.latency, 0) + ' ms · ' + fmt(T.rxRate, 0) + ' Hz' : 'sem dados')
};
function updateLive() { $$('[data-live]').forEach(el => { if (!el.offsetParent) return; const f = LIVE[el.dataset.live]; if (f) { const t = f(); if (el.textContent !== t) el.textContent = t; } }); }

/* =============================== GPS =============================== */
function initGPS() {
  const L = $('#ledsL'), R = $('#ledsR'); for (let i = 0; i < 8; i++) { L.appendChild(document.createElement('i')); R.appendChild(document.createElement('i')); }
  const c = $('#gpsCanvas'), pts = new Map(); let d0 = 0, z0 = 1, moved = false;
  c.addEventListener('wheel', e => { e.preventDefault(); UI.gps.zoom = clamp(UI.gps.zoom * (e.deltaY < 0 ? 1.12 : 0.89), 0.3, 30); }, { passive: false });
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = UI.gps.zoom; } });
  c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); moved = true; if (pts.size === 2) { const [a, b] = [...pts.values()]; UI.gps.zoom = clamp(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / (d0 || 1), 0.3, 30); } });
  c.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (!moved && UI.draw && Map2D.last) { const r = c.getBoundingClientRect(), d = DPR(), w = Map2D.toWorld(Map2D.last, (e.clientX - r.left) * d, (e.clientY - r.top) * d); drawTap(w); } });
  c.addEventListener('pointercancel', e => pts.delete(e.pointerId));
  bindZoom3D($('#v3dCanvas'));
  $('#bA').onclick = () => G.markA(); $('#bB').onclick = () => G.markB(); $('#bPause').onclick = () => G.togglePause(); $('#bMark').onclick = markSheet;
  $('#bRecalc').onclick = () => { G.recalc(); G.updateLine(true); toast('Rotas e cabeceiras recalculadas'); };
  $('#bZin').onclick = () => UI.gps.zoom = clamp(UI.gps.zoom * 1.3, 0.3, 30); $('#bZout').onclick = () => UI.gps.zoom = clamp(UI.gps.zoom / 1.3, 0.3, 30);
  $('#bView').onclick = () => { S.mapUp = S.mapUp === 'heading' ? 'north' : 'heading'; saveSettings(); };
  $('#b3d').onclick = () => { UI.view3d = !UI.view3d; $('#gpsCanvas').classList.toggle('hidden', UI.view3d); $('#v3dCanvas').classList.toggle('hidden', !UI.view3d); $('#b3d').classList.toggle('on', UI.view3d); };
  $('#bFull').onclick = toggleFull; $$('[data-panel]').forEach(b => b.onclick = () => openPanel(b.dataset.panel)); $('#drClose').onclick = () => openPanel(null);
  const hold = (el, d, u) => { el.addEventListener('pointerdown', e => { e.preventDefault(); d(); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, u)); };
  hold($('#dpL'), () => Sim.steerInput = 1, () => Sim.steerInput = 0); hold($('#dpR'), () => Sim.steerInput = -1, () => Sim.steerInput = 0);
  $('#dpUp').onclick = () => { Sim.manualSpeed = clamp(Sim.manualSpeed + 1, 0, 30); toast(`Velocidade ${Sim.manualSpeed} km/h`); }; $('#dpDn').onclick = () => { Sim.manualSpeed = clamp(Sim.manualSpeed - 1, 0, 30); toast(`Velocidade ${Sim.manualSpeed} km/h`); };
  $('#dmOk').onclick = () => drawFinish(true); $('#dmCancel').onclick = () => drawFinish(false);
  renderMcard();
}
function bindZoom3D(c) { const pts = new Map(); let d0 = 0, z0 = 0; c.addEventListener('wheel', e => { e.preventDefault(); View3D.tDist = clamp(View3D.tDist * (e.deltaY < 0 ? 0.88 : 1.12), 12, 260); }, { passive: false });
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = View3D.tDist; } });
  c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; View3D.tDist = clamp(z0 * d0 / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1), 12, 260); } else { View3D.cinematic = false; View3D.tYaw -= (e.clientX - p[0]) * 0.008; View3D.tPitch = clamp(View3D.tPitch + (e.clientY - p[1]) * 0.006, 0.08, 1.45); } });
  const up = e => pts.delete(e.pointerId); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); }
function toggleFull() {
  const on = !document.body.classList.contains('fs'); document.body.classList.toggle('fs', on); $('#bFull').classList.toggle('on', on);
  try { if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
}
function renderMcard() {
  const v = T.vehicle, im = T.impl, el = $('#mcard'); if (!el) return;
  if (!v) { el.innerHTML = '<div class="hd"><div class="nm"><b>Sem máquina</b><small>Entre em um veículo no jogo</small></div></div>'; return; }
  const ph = Equip.photo(v);
  el.innerHTML = `<div class="hd"><button class="ph" data-equip="vehicle" aria-label="Abrir máquina">${ph ? `<img src="${esc(ph.src)}" alt="">` : svg('maq')}</button><div class="nm"><b>${esc(v.name)}</b><small>${esc(im.id != null ? im.name : 'sem implemento')} · ${esc(im.opName || '')}</small></div><button class="ibtn" id="mcMin" aria-label="Recolher">${UI.mcMin ? '▴' : '▾'}</button></div>
    <div class="acts">${im.id != null && Remote.has(im, 'lower') ? `<button class="gb" data-ctl="${im.id}|lower|">${svg('down')}<span>Abaixar</span></button>` : ''}${im.id != null && Remote.has(im, 'turnOn') ? `<button class="gb" data-ctl="${im.id}|turnOn|">${svg('on')}<span>Ligar</span></button>` : ''}
    <button class="gb" id="mcPilot">${svg('pilot')}<span>Piloto</span></button><button class="gb on" id="mcStop">${svg('stop')}<span>PARAR</span></button></div>`;
  el.classList.toggle('min', !!UI.mcMin);
  $('#mcMin').onclick = () => { UI.mcMin = !UI.mcMin; renderMcard(); }; $('#mcPilot').onclick = () => G.setPilot(!G.pilot); $('#mcStop').onclick = () => Auto.stopAll();
}
function updateGPS() {
  const x = G.xte * 100, has = !!G.pattern, n = has ? Math.min(8, Math.round(Math.abs(x) / 2.5)) : 0;
  $('#gXte').textContent = has ? (Math.abs(x) < 0.5 ? '0' : (x > 0 ? '◂ ' : '') + fmt(Math.abs(x), Math.abs(x) < 10 ? 1 : 0) + (x < 0 ? ' ▸' : '')) : '—';
  $('#gXteLbl').textContent = has ? `LINHA ${G.lineK} · cm` : 'SEM LINHA';
  const cls = i => i < 2 ? 'a' : i < 5 ? 'b' : 'c';
  [...$('#ledsL').children].forEach((el, i) => { const k = 7 - i; el.className = x > 0 && k < n ? cls(k) : ''; }); [...$('#ledsR').children].forEach((el, i) => { el.className = x < 0 && i < n ? cls(i) : ''; });
  if (has && n === 0) { $('#ledsL').lastChild.className = 'a'; $('#ledsR').firstChild.className = 'a'; }
  const st = Coverage.stats(); $('#gSpd').textContent = T.vehicle ? fmt(T.vehicle.speed, 1) : '—'; $('#gArea').textContent = fmt(st.coveredHa, 2); $('#gPct').textContent = fmt(st.pct, 0) + '%';
  $('#gPrec').textContent = has ? fmt(G.precision, 0) + '%' : '—'; $('#gPrecBar').style.width = (has ? G.precision : 0) + '%';
  $('#bA').classList.toggle('on', !!G.aPending); $('#bPause').classList.toggle('on', G.paused); $('#bViewLbl').textContent = S.mapUp === 'heading' ? 'Rumo' : 'Norte';
  $('#pad').classList.toggle('hidden', S.source !== 'sim');
  const mp = $('#mcPilot'); if (mp) { mp.classList.toggle('on', G.pilot && !G.paused); mp.querySelector('span').textContent = G.pilot ? (G.state === 'turn' ? 'Manobra' : G.paused ? 'Pausado' : 'Ligado') : 'Piloto'; }
  $$('#mcard [data-ctl] span').forEach(sp => { const k = sp.closest('[data-ctl]'), [, a] = k.dataset.ctl.split('|'); sp.textContent = a === 'lower' ? (T.impl.lowered ? 'Levantar' : 'Abaixar') : (T.impl.turnedOn ? 'Desligar' : 'Ligar'); });
  const hb = $('#headBan'), dh = G.distHead, show = S.headlandAssist && dh != null && dh < 40 && dh > -8 && T.impl.width > 0 && !(G.pilot && G.state === 'contour') && !UI.draw;
  hb.classList.toggle('hidden', !show);
  if (show) { $('#hbDist').textContent = fmt(Math.max(0, dh), 0); const rec = (T.impl.speed || 10) * G.mode().speedF, li = $$('#hbSteps li'); li[0].classList.toggle('done', T.vehicle.speed < rec * 0.75); li[1].classList.toggle('done', !T.impl.lowered); li[2].classList.toggle('done', G.state === 'turn'); }
}
function drawGPS() {
  const c = $('#gpsCanvas'), [W, H] = sizeCanvas(c), v = T.vehicle, ctx = c.getContext('2d');
  const view = v ? { cx: v.x, cz: v.z, scale: UI.gps.zoom * DPR(), rot: S.mapUp === 'heading' ? Math.PI + v.h : 0, ay: S.mapUp === 'heading' ? 0.62 : 0.5 } : Map2D.fit(T.field.poly, W, H);
  Map2D.draw(ctx, W, H, view, { drawPoly: UI.draw && UI.draw.pts });
}
/* modos de desenho no mapa: área de exclusão por toques ou centro do plantio circular */
function startDraw(kind) { UI.draw = { kind, pts: [] }; go('gps'); openPanel(null); $('#drawMode').classList.remove('hidden'); $('#dmText').textContent = kind === 'pivot' ? 'Toque no centro do plantio circular' : 'Toque os cantos da área de exclusão'; S.mapUp = 'north'; }
function drawTap(w) { if (!UI.draw) return; if (UI.draw.kind === 'pivot') { G.pivotAt(w); return drawFinish(false); } UI.draw.pts.push(w); Snd.click(); }
function drawFinish(ok) { const d = UI.draw; UI.draw = null; $('#drawMode').classList.add('hidden'); if (ok && d && d.kind === 'excl') { if (d.pts.length >= 3) G.addExclusion(d.pts); else toast('Toque pelo menos 3 pontos', 'warn'); } }

/* painéis retráteis do GPS */
function openPanel(p) {
  UI.panel = p; $('#drawer').classList.toggle('open', !!p); $$('[data-panel]').forEach(b => b.classList.toggle('on', b.dataset.panel === p)); if (!p) return;
  const titles = { lines: 'Linhas e padrões', adjust: 'Ajustes de trabalho', op: 'Operação', dash: 'Painel da operação', layers: 'Camadas e legenda' };
  $('#drTitle').textContent = titles[p]; const el = $('#drIn');
  if (p === 'lines') {
    el.innerHTML = `<div class="grp">Padrão atual</div><div class="kv"><span>Linha</span><span data-live="line"></span></div>
      <div class="grp">Criar</div><div class="cards">
      <button class="btn blk" id="plAB">Linha A-B (marcar A e B dirigindo)</button>
      <div class="field"><label>A+ por ângulo <output id="angO">${UI.ang || 90}°</output></label><input type="range" id="ang" min="0" max="359" value="${UI.ang || 90}"><div class="row"><button class="btn sm" id="angM">−1°</button><button class="btn sm" id="angP">+1°</button><button class="btn sm w" id="angGo">Criar A+</button></div></div>
      <button class="btn blk" id="plLong">A-B pelo maior lado do talhão</button>
      <button class="btn blk" id="plCurve">${G.curveRec ? '■ Concluir curva adaptativa' : 'Curva adaptativa (gravar dirigindo)'}</button>
      <button class="btn blk" id="plCont">Contorno do talhão</button>
      <div class="row"><button class="btn" style="flex:1" id="plPivHere">Circular: centro aqui</button><button class="btn" style="flex:1" id="plPivTap">Circular: tocar no mapa</button></div>
      <button class="btn blk" id="plPlan" data-go="ops/plan">Calcular melhor estratégia…</button>
      <button class="btn blk" id="plClear">Apagar linha</button></div>`;
    $('#plAB').onclick = () => { openPanel(null); toast('Use os botões A e B à esquerda do mapa'); };
    const ang = $('#ang'); ang.oninput = () => { UI.ang = +ang.value; $('#angO').textContent = ang.value + '°'; };
    $('#angM').onclick = () => { ang.value = (+ang.value + 359) % 360; ang.oninput(); }; $('#angP').onclick = () => { ang.value = (+ang.value + 1) % 360; ang.oninput(); };
    $('#angGo').onclick = () => G.abFromAngle(+ang.value); $('#plLong').onclick = () => G.abFromLongestEdge();
    $('#plCurve').onclick = () => { if (G.curveRec) G.stopCurve(); else G.startCurve(); openPanel('lines'); }; $('#plCont').onclick = () => G.contourFromBoundary();
    $('#plPivHere').onclick = () => G.pivotAt([T.vehicle.x, T.vehicle.z]); $('#plPivTap').onclick = () => startDraw('pivot'); $('#plClear').onclick = () => G.clearAB();
  } else if (p === 'adjust') {
    el.innerHTML = `<div class="grp">Ajuste fino do alinhamento</div><div class="row"><button class="btn" style="flex:1" id="offL">◂ ${fmt(S.offsetStep * 100, 0)} cm</button><b class="num" id="offV" style="min-width:80px;text-align:center">${fmt(S.offset * 100, 0)} cm</b><button class="btn" style="flex:1" id="offR">${fmt(S.offsetStep * 100, 0)} cm ▸</button></div>
      ${fields(['offsetStep', 'effWidthPct', 'overlapTol', 'firstPass', 'workSide', 'turnRadius', 'turnStyle', 'headlandPasses', 'headlandOrder', 'safety', 'workSpeed', 'turnSpeed', 'speedLimit', 'pilotMode', 'lookahead', 'sensitivity'])}`;
    const off = d => { S.offset = +(S.offset + d).toFixed(3); saveSettings(); G.cache.clear(); $('#offV').textContent = fmt(S.offset * 100, 0) + ' cm'; syncSettingsUI(); };
    $('#offL').onclick = () => off(S.offsetStep); $('#offR').onclick = () => off(-S.offsetStep); bindSettings(el);
  } else if (p === 'op') { el.innerHTML = serviceHTML(true); bindService(el); }
  else if (p === 'dash') {
    el.innerHTML = `<div class="metric">${[['Velocidade', 'spd'], ['Referência', 'rec'], ['Motor', 'rpm'], ['Combustível', 'fuel'], ['Consumo', 'fuelRate'], ['Área', 'area'], ['Concluído', 'pct'], ['Talhão', 'fieldHa'], ['Sobreposição', 'ov'], ['Falhas', 'gaps'], ['Tempo restante', 'eta'], ['Seções', 'secs'], ['Piloto', 'pilot'], ['Linha', 'line'], ['Desvio', 'xte'], ['Automação', 'auto'], ['Horas do motor', 'hours'], ['Conexão', 'lat']].map(([l, k]) => `<div><small>${l}</small><b class="num" data-live="${k}"></b></div>`).join('')}</div>
      <div class="grp">Eficiência da passada</div><div id="effBox" class="kv"><span>Nota</span><span>—</span></div>`;
  } else if (p === 'layers') {
    el.innerHTML = `<div class="grp">Legenda (sem depender de cor)</div>
      ${[['#161616', 'Área pendente (fundo escuro)'], ['#787878', 'Área trabalhada (cinza médio)'], ['repeating-linear-gradient(45deg,#bebebe 0 2px,#fff 2px 3px)', 'Sobreposta (trama clara)'], ['repeating-linear-gradient(45deg,#fff 0 4px,#1e1e1e 4px 8px)', 'Falha (listras brancas)'], ['repeating-linear-gradient(45deg,#292929 0 3px,#a5a5a5 3px 4px)', 'Área de exclusão (hachura + borda tracejada)'], ['repeating-linear-gradient(135deg,transparent 0 5px,#3a3a3a 5px 6px)', 'Cabeceira / bordadura (hachura fina)']].map(([bg, t]) => `<div class="trow"><span>${t}</span><span class="sw legend" style="display:inline-block;width:40px;height:20px;border-radius:5px;border:1px solid #444;background:${bg}"></span></div>`).join('')}
      <div class="trow"><span>Linha ativa: branca contínua · próxima: tracejada clara · outras: cinza fino</span></div>${fields(['showOverlap', 'showGaps', 'mapUp'])}`;
    bindSettings(el);
  }
  updateLive();
}

/* ------------------------------- marcações ------------------------------- */
function sheet(title, html, onMount) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}"><header><b>${esc(title)}</b><button class="ibtn" data-close aria-label="Fechar">✕</button></header><div class="in">${html}</div></div>`;
  const close = () => { bg.remove(); if (bg._onClose) bg._onClose(); }; bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(bg); if (onMount) onMount(bg.querySelector('.in'), close, bg); return { close, el: bg };
}
function confirmUI(text, fn) { sheet('Confirmar', `<p style="font-size:16px;margin:4px 0 16px">${esc(text)}</p><div class="row"><button class="btn w" style="flex:1" data-yes>Confirmar</button><button class="btn" style="flex:1" data-close>Cancelar</button></div>`, (el, close) => { $('[data-yes]', el).onclick = () => { close(); fn(); }; }); }
function markSheet() {
  sheet('Marcar ponto', `<div class="ctl">${Object.entries(MARKER_TYPES).map(([k, m]) => `<button class="key" data-mk="${k}"><b style="font-size:22px">${m.icon}</b><span>${m.name}</span></button>`).join('')}</div><div class="note" style="margin-top:10px">Obstáculos geram desvio automático na passada e desligam as seções num raio de 3 m.</div>`,
    (el, close) => $$('[data-mk]', el).forEach(b => b.onclick = () => { G.addMarker(b.dataset.mk); close(); }));
}

/* =============================== MÁQUINA =============================== */
function photoBox(o, big) {
  const ph = Equip.photo(o);
  if (ph) return `<img src="${esc(ph.src)}" alt="${esc(o.name)}"><span class="src">Fonte: ${esc(ph.source)}</span>`;
  return big ? `<div class="ph-empty">${Equip.techSVG(o)}<span>Sem fotografia confirmada deste modelo. ${o.sim ? 'Equipamento fictício do simulador.' : 'Busque na internet, use a imagem do catálogo do jogo ou envie uma foto.'}</span></div>` : svg('maq');
}
function renderMine(el) {
  const v = T.vehicle; if (!v) { el.innerHTML = '<div class="card"><h3>Minha máquina</h3><div class="empty">Nenhuma máquina conectada. Entre em um veículo no jogo (ou use o simulador).</div></div>'; return; }
  const e = Equip.entry(v), groups = { front: [], rear: [], trailed: [] }; T.impls.forEach(i => (groups[i.position] || groups.rear).push(i));
  el.innerHTML = `<div class="hero"><button class="ph" data-equip="vehicle" style="width:100%">${photoBox(v, true)}</button>
    <div class="info"><div class="row" style="justify-content:space-between"><div><h2>${esc(v.brand ? v.brand + ' ' : '')}${esc(v.model || v.name)}</h2><div class="sub2">${esc(v.name)}</div></div><button class="btn sm w" data-equip="vehicle">Detalhes</button></div>
      <div class="row" style="margin-top:10px">${v.power ? `<span class="tag">${fmt(v.power, 0)} cv (FS25)</span>` : ''}${v.maxSpeed ? `<span class="tag">máx. ${v.maxSpeed} km/h</span>` : ''}<span class="tag">${esc(v.category || 'categoria —')}</span>${v.mod ? `<span class="tag dash">MOD ${esc(v.mod)}</span>` : ''}${v.dlc ? `<span class="tag dash">DLC ${esc(v.dlc)}</span>` : ''}${v.sim ? '<span class="tag dash">SIMULADOR</span>' : ''}
      ${Object.entries(v.configs || {}).slice(0, 6).map(([k, x]) => `<span class="tag">${esc(k)}: ${esc(x)}</span>`).join('')}</div>
      <div class="mut" style="font-size:12px;margin-top:8px">Reconhecida automaticamente${e && e.firstSeen ? ' em ' + new Date(e.firstSeen).toLocaleDateString('pt-BR') : ''} · atualizada a cada troca de veículo ou implemento.</div></div></div>
    ${['front', 'rear', 'trailed'].map(p => groups[p].length ? `<div class="grp">Implemento ${POS_NAMES[p].toLowerCase()}</div>${groups[p].map(i => `<button class="eq" data-equip="${i.id}"><span class="th">${photoBox(i)}</span><span class="tx"><b>${esc(i.name)}</b><small>${esc(catLabel(i))} · ${i.workWidth ? fmt(i.workWidth, 2) + ' m' : 'sem largura'} · ${implStatus(i)}</small></span><span>›</span></button>`).join('<div style="height:6px"></div>')}` : '').join('')}
    ${!T.impls.length ? '<div class="grp">Implementos</div><div class="empty">Nenhum implemento acoplado.</div>' : ''}
    ${S.source === 'sim' ? `<div class="grp">Simulador: trocar conjunto</div><div class="chips">${Object.keys(SimGame.SETUPS).map(k => `<button class="chip ${Link.sim && Link.sim.setup === k ? 'on' : ''}" data-setup="${k}">${k}</button>`).join('')}</div>` : ''}`;
  $$('[data-setup]', el).forEach(b => b.onclick = () => { Store.set('simSetup', b.dataset.setup); Link.sim.load(b.dataset.setup); toast('Conjunto trocado: o app reconheceu sozinho'); });
}
const catLabel = o => OPS[catInfo(o.category, o.fillUnits).op].name;
const implStatus = i => [i.lowered ? 'abaixado' : (i.caps.includes('lower') ? 'levantado' : null), i.turnedOn ? 'ligado' : null, i.fold ? (i.fold.unfolded ? 'aberto' : 'dobrado') : null].filter(Boolean).join(', ') || 'parado';

function openEquip(id) {
  const o = id === 'vehicle' ? T.vehicle : findObj(id) || (Equip.lib[id] && Object.assign({ caps: [], fillUnits: [], detached: true, configFile: id }, Equip.lib[id].game)); if (!o) return;
  const tgt = id === 'vehicle' ? 'vehicle' : o.id, tabs = [['foto', 'Foto'], ['tec', 'Vista técnica'], ['3d', 'Modelo 3D'], ['spec', 'Especificações'], ['cmd', 'Comandos'], ['man', 'Manutenção']];
  let tab = 'foto', raf = 0;
  const s = sheet(o.name, `<div class="subnav" style="padding:0 0 10px">${tabs.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div><div id="eqBody"></div>`, (el, close, bg) => {
    const body = $('#eqBody', el);
    const show = t => {
      tab = t; cancelAnimationFrame(raf); $$('[data-t]', el).forEach(b => b.classList.toggle('on', b.dataset.t === t));
      const e = Equip.entry(o) || { photos: [], lookups: {} }, look = e.lookups || {};
      if (t === 'foto') {
        const cands = (look.brave && look.brave.photos) || [];
        body.innerHTML = `<div class="hero"><div class="ph">${photoBox(o, true)}</div></div>
          <div class="row" style="margin-top:10px"><label class="btn">${svg('cam')}<span>Enviar foto</span><input type="file" accept="image/*" id="eqUp" hidden></label>
          ${S.source === 'bridge' && !o.sim ? '<button class="btn" id="eqGame">Imagem do catálogo do jogo</button><button class="btn w" id="eqLook">Buscar na internet</button>' : ''}</div>
          ${o.sim ? '<div class="note" style="margin-top:10px">Equipamento fictício do simulador: não existe modelo real para pesquisar. Envie uma foto se quiser.</div>' : ''}
          ${(e.photos || []).length ? `<div class="grp">Fotografias salvas</div><div class="gal">${e.photos.map((p, i) => `<figure><img src="${esc(p.data || Link.imgUrl(p.file))}" alt=""><figcaption>${esc(p.source)}<br><button class="btn sm" data-rm="${i}">Remover</button></figcaption></figure>`).join('')}</div>` : ''}
          ${cands.length ? `<div class="grp">Candidatas da internet — confirme só se for o modelo exato</div><div class="gal">${cands.map((c, i) => `<figure><img src="${esc(c.thumb || c.url)}" alt="" referrerpolicy="no-referrer"><figcaption>${c.official ? '<b>Site oficial</b><br>' : ''}<a href="${esc(c.page)}" target="_blank" rel="noopener" style="color:#fff">${esc(new URL(c.page).hostname)}</a><br><button class="btn sm w" data-cf="${i}">É este modelo</button></figcaption></figure>`).join('')}</div>` : ''}`;
        $('#eqUp', body).onchange = async ev => { const f = ev.target.files[0]; if (!f) return; try { await Equip.upload(o, f); toast('Foto salva na biblioteca'); show('foto'); renderAll(); } catch (er) { toast(er.message, 'warn'); } };
        if ($('#eqGame', body)) $('#eqGame', body).onclick = async () => { try { await Equip.gameImage(o); toast('Imagem do catálogo importada'); show('foto'); renderAll(); } catch (er) { toast(er.message, 'warn', 6000); } };
        if ($('#eqLook', body)) $('#eqLook', body).onclick = async ev => { ev.target.disabled = true; ev.target.textContent = 'Buscando…'; try { const r = await Equip.lookup(o, 'all', true); if (r.braveError) toast('Fotos: ' + r.braveError, 'warn', 6000); if (r.anthropicError) toast('Ficha: ' + r.anthropicError, 'warn', 6000); show('foto'); } catch (er) { toast(er.message, 'warn', 6000); ev.target.disabled = false; ev.target.textContent = 'Buscar na internet'; } };
        $$('[data-rm]', body).forEach(b => b.onclick = async () => { await Equip.removePhoto(o, e.photos[+b.dataset.rm]); show('foto'); renderAll(); });
        $$('[data-cf]', body).forEach(b => b.onclick = async () => { try { await Equip.confirmPhoto(o, cands[+b.dataset.cf]); toast('Foto confirmada e salva'); show('foto'); renderAll(); } catch (er) { toast(er.message, 'warn'); } });
      } else if (t === 'tec') body.innerHTML = `<div class="card" style="background:var(--k)">${Equip.techSVG(o)}</div><div class="note" style="margin-top:8px">Desenho técnico próprio do app com as medidas informadas pelo FS25.</div>`;
      else if (t === '3d') {
        body.innerHTML = `<div class="twinwrap"><canvas id="eqTwin"></canvas><span class="lab">Representação aproximada · arraste para girar</span></div>`;
        Twin.sel = tgt; const c = $('#eqTwin', body); bindTwin(c); let lt = now(); const loop = () => { const t2 = now(), [W, H] = sizeCanvas(c); Twin.draw(c.getContext('2d'), W, H, Math.min(0.1, t2 - lt)); lt = t2; raf = requestAnimationFrame(loop); }; loop();
      } else if (t === 'spec') {
        const sp = (look.anthropic && look.anthropic.spec) || null, g = o;
        const gameRows = [['Fabricante', g.brand], ['Modelo', g.model], ['Categoria no jogo', g.category], ['Potência', g.power ? fmt(g.power, 0) + ' cv' : null], ['Velocidade máxima', g.maxSpeed ? g.maxSpeed + ' km/h' : null], ['Largura de trabalho', (g.workWidth || g.width) ? fmt(g.workWidth || g.width, 2) + ' m' : null],
          ['Reservatórios', (g.fillUnits || g.fill || []).map(f => `${f.title || f.type}: ${fmt(f.cap, 0)} L`).join(' · ') || null], ['Configuração', Object.entries(g.configs || {}).map(([k, x]) => `${k}: ${x}`).join(' · ') || null], ['MOD / DLC', g.mod || g.dlc || (g.sim ? 'Simulador' : 'Jogo base')], ['Funções disponíveis', (g.caps || []).map(c => CAP_NAMES[c] || c).join(', ') || '—']];
        const realRows = sp ? Object.keys(SPEC_LABELS).map(k => [SPEC_LABELS[k], sp[k]]) : [];
        const wReal = sp && sp.largura_trabalho_m && parseFloat(String(sp.largura_trabalho_m.valor).replace(',', '.')), wGame = g.workWidth || g.width;
        body.innerHTML = `<div class="card" style="background:var(--k)"><h3>No Farming Simulator 25 <span class="tag w">usado nos controles</span></h3><table class="spec">${gameRows.map(([a, b]) => `<tr><td class="mut">${a}</td><td>${esc(b || '—')}</td></tr>`).join('')}</table></div>
          <div class="card" style="background:var(--k);margin-top:10px"><h3>Fabricante (equipamento real)</h3>${sp ? (sp.modelo_real_encontrado === false ? '<div class="empty">A busca não encontrou um modelo real correspondente (pode ser um equipamento fictício ou de MOD).</div>' : `<table class="spec"><tr><th>Campo</th><th>Valor</th><th>Fonte</th></tr>${realRows.map(([a, x]) => `<tr><td class="mut">${a}</td><td>${x ? esc(x.valor) : '<span class="mut">não encontrado</span>'}</td><td>${x && x.fonte ? `<a href="${esc(x.fonte)}" target="_blank" rel="noopener">${esc(new URL(x.fonte).hostname)}</a>` : ''}</td></tr>`).join('')}</table>
            <div class="mut" style="font-size:12px;margin-top:6px">Consultado em ${new Date(look.anthropic.fetchedAt).toLocaleString('pt-BR')}.</div>`) : `<div class="empty">${o.sim ? 'Equipamento fictício: sem especificação real.' : S.source !== 'bridge' ? 'A busca roda no serviço do PC (modo FS25).' : 'Ainda não consultado — use “Buscar na internet” na aba Foto.'}</div>`}
          ${wReal && wGame && Math.abs(wReal - wGame) > 0.05 ? `<div class="note" style="margin-top:8px">A largura do jogo (${fmt(wGame, 2)} m) difere da real (${fmt(wReal, 2)} m). Os controles e as automações usam a do jogo.</div>` : ''}</div>
          ${look.brave && look.brave.links ? `<div class="card" style="background:var(--k);margin-top:10px"><h3>Páginas e manuais encontrados</h3>${look.brave.links.slice(0, 8).map(l => `<div class="kv"><span>${l.official ? 'oficial' : ''}${l.manual ? ' manual' : ''}</span><span><a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:#fff">${esc(l.title || l.url)}</a></span></div>`).join('')}</div>` : ''}`;
      } else if (t === 'cmd') { body.innerHTML = o.detached ? '<div class="empty">Este equipamento não está acoplado agora: comandos indisponíveis.</div>' : ctlKeysHTML(o, tgt) + unsupportedHTML(o, tgt === 'vehicle' ? 'vehicle' : 'impl'); holdBind(body); updateCtls(); }
      else if (t === 'man') {
        const sp = look.anthropic && look.anthropic.spec;
        body.innerHTML = `<div class="card" style="background:var(--k)"><h3>Estado no jogo</h3>${[['Horas de operação', o.hours != null ? fmt(o.hours, 1) + ' h' : null], ['Danos', o.damage != null ? fmt(o.damage * 100, 0) + '%' : null], ['Desgaste (pintura)', o.wear != null ? fmt(o.wear * 100, 0) + '%' : null]].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${b || 'não informado'}</span></div>`).join('')}
          ${o.damage > 0.25 ? '<div class="note" style="margin-top:8px">Dano acima de 25%: leve a máquina à oficina no jogo; o desempenho cai com o dano.</div>' : ''}</div>
          <div class="card" style="background:var(--k);margin-top:10px"><h3>Fabricante</h3>${sp && (sp.manual_url || sp.manutencao) ? `${sp.manual_url ? `<div class="kv"><span>Manual</span><span><a href="${esc(sp.manual_url.valor || sp.manual_url.fonte)}" target="_blank" rel="noopener" style="color:#fff">abrir</a></span></div>` : ''}${sp.manutencao ? `<div class="kv"><span>Manutenção</span><span>${esc(sp.manutencao.valor)} <a href="${esc(sp.manutencao.fonte)}" target="_blank" rel="noopener" style="color:#fff">fonte</a></span></div>` : ''}` : '<div class="empty">Sem informações de manutenção consultadas.</div>'}</div>`;
      }
    };
    $$('[data-t]', el).forEach(b => b.onclick = () => show(b.dataset.t)); show('foto'); bg._onClose = () => cancelAnimationFrame(raf);
  });
}
function bindTwin(c) {
  const pts = new Map(); let d0 = 0, z0 = 0, moved = false;
  c.addEventListener('wheel', e => { e.preventDefault(); Twin.tDist = clamp(Twin.tDist * (e.deltaY < 0 ? 0.9 : 1.1), 7, 40); }, { passive: false });
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = Twin.tDist; } });
  c.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; const p = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 1) moved = true; if (pts.size === 2) { const [a, b] = [...pts.values()]; Twin.tDist = clamp(z0 * d0 / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1), 7, 40); } else { Twin.tYaw -= (e.clientX - p[0]) * 0.01; Twin.tPitch = clamp(Twin.tPitch + (e.clientY - p[1]) * 0.006, 0.05, 1.3); } });
  c.addEventListener('pointerup', e => { pts.delete(e.pointerId); if (!moved) { const r = c.getBoundingClientRect(), d = DPR(), comp = Twin.pick((e.clientX - r.left) * d, (e.clientY - r.top) * d); if (comp != null) { Twin.sel = comp; Snd.click(); Bus.emit('twinSel', comp); } } });
}
function renderConsole(el) {
  const v = T.vehicle; if (!v) { el.innerHTML = '<div class="empty">Sem máquina conectada.</div>'; return; }
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn stop" style="flex:1" id="cStop">PARAR AUTOMAÇÃO E PILOTO</button><button class="btn" id="cEm">${T.emergency ? 'Liberar emergência' : 'Emergência'}</button></div>
    <div class="cards c2"><div class="card"><h3>${esc(v.name)}</h3>${ctlKeysHTML(v, 'vehicle')}${unsupportedHTML(v, 'vehicle')}</div>
    <div class="card"><h3>Velocidades</h3>
      ${Remote.has(v, 'cruise') ? `<div class="trow"><div>Controle de velocidade do jogo<small data-live="spd"></small></div><div class="stepper"><button id="crM">−</button><b class="num" id="crV">${fmt(v.cruise.speed || 10, 0)}</b><button id="crP">+</button></div></div>` : ''}
      ${fields(['workSpeed', 'turnSpeed', 'speedLimit'])}<div class="note">Velocidade de trabalho, de manobra e limite valem para o piloto do app e para as automações.</div></div></div>
    ${T.impls.map(i => `<div class="card" style="margin-top:10px"><h3>${esc(POS_NAMES[i.position] || '')} · ${esc(i.name)}</h3>${ctlKeysHTML(i, i.id)}${i.sections && Remote.has(i, 'sections') ? `<div class="grp">Seções nativas do implemento</div><div class="chips">${i.sections.map((s, k) => `<button class="chip ${s ? 'on' : ''}" data-sec="${i.id}|${k}">S${k + 1}</button>`).join('')}</div>` : ''}${unsupportedHTML(i, 'impl')}</div>`).join('')}`;
  holdBind(el); bindSettings(el); updateCtls();
  $('#cStop', el).onclick = () => Auto.stopAll(); $('#cEm', el).onclick = () => T.emergency ? Auto.release() : confirmUI('Acionar parada de emergência? A máquina freia e fica parada até você liberar.', () => Auto.emergency());
  const cr = d => { const s = clamp((v.cruise.speed || 10) + d, 1, v.maxSpeed || 50); $('#crV').textContent = fmt(s, 0); Remote.send('vehicle', 'cruise', { speed: s }, 'Velocidade do cruzeiro'); };
  if ($('#crM', el)) { $('#crM', el).onclick = () => cr(-1); $('#crP', el).onclick = () => cr(1); }
  $$('[data-sec]', el).forEach(b => b.onclick = () => { const [id, k] = b.dataset.sec.split('|'), im = findObj(id), arr = im.sections.slice(); arr[+k] = !arr[+k]; Remote.send(im.id, 'sections', arr, `Seção ${+k + 1}`); });
}
function renderTwinSub(el) {
  el.innerHTML = `<div class="twinwrap"><canvas id="twinCanvas"></canvas><span class="lab">Representação aproximada (não é o modelo do fabricante) · toque num componente</span></div><div class="card" style="margin-top:10px" id="twinSel"></div>`;
  bindTwin($('#twinCanvas', el)); twinSel();
}
function twinSel() { const box = $('#twinSel'); if (!box) return; const o = findObj(Twin.sel) || T.vehicle; if (!o) return; const tgt = o === T.vehicle ? 'vehicle' : o.id; box.innerHTML = `<h3>${esc(o.name)} <button class="btn sm" data-equip="${tgt}">Detalhes</button></h3>${ctlKeysHTML(o, tgt)}`; holdBind(box); updateCtls(); }
Bus.on('twinSel', twinSel);

/* =============================== OPERAÇÕES =============================== */
const SERVICE_METRICS = {
  plantio: [['Cultura', 'crop'], ['Sementes', 'seed'], ['Fertilizante', 'fert'], ['Velocidade', 'spd'], ['Área plantada', 'area'], ['Seções', 'secs'], ['Sobreposição', 'ov'], ['Falhas', 'gaps'], ['Previsão de término', 'eta'], ['Automação de cabeceira', 'auto']],
  pulverizacao: [['Tanque', 'tank'], ['Largura da barra', 'width'], ['Seções', 'secs'], ['Velocidade', 'spd'], ['Área pulverizada', 'area'], ['Sobreposição', 'ov'], ['Reabastecimento', 'refill'], ['Previsão de término', 'eta']],
  colheita: [['Cultura colhida', 'crop'], ['Graneleiro', 'grain'], ['Produtividade', 'yield'], ['Área colhida', 'area'], ['Enchimento previsto', 'grainEta'], ['Velocidade', 'spd'], ['Previsão de término', 'eta']],
  preparo: [['Largura operacional', 'width'], ['Velocidade', 'spd'], ['Área trabalhada', 'area'], ['Consumo', 'fuelRate'], ['Consumo por área', 'fuelHa'], ['Linhas', 'line'], ['Previsão de término', 'eta']],
  adubacao: [['Produto', 'fert'], ['Largura', 'width'], ['Velocidade', 'spd'], ['Área', 'area'], ['Reabastecimento', 'refill'], ['Sobreposição', 'ov']],
  outros: [['Largura', 'width'], ['Velocidade', 'spd'], ['Área', 'area'], ['Consumo', 'fuelRate'], ['Previsão de término', 'eta']]
};
const SERVICE_GROUP = { plantio: 'plantio', semeadura: 'plantio', pulverizacao: 'pulverizacao', colheita: 'colheita', silagem: 'colheita', gradagem: 'preparo', preparo: 'preparo', subsolagem: 'preparo', aracao: 'preparo', adubacao: 'adubacao', calcario: 'adubacao' };
const NOT_IN_GAME = { plantio: ['Número de linhas', 'Espaçamento', 'Profundidade'], preparo: ['Profundidade'], pulverizacao: ['Taxa de aplicação por bico'] };
function serviceHTML(compact) {
  const im = T.impl, op = im.op, grp = SERVICE_GROUP[op] || 'outros', compat = Equip.compatibleOps(), e = Equip.entry(im) || {}, sp = e.lookups && e.lookups.anthropic && e.lookups.anthropic.spec;
  const realInfo = (NOT_IN_GAME[grp] || []).map(l => { const key = { 'Número de linhas': 'numero_linhas', 'Espaçamento': 'espacamento_linhas_cm' }[l], x = key && sp && sp[key]; return `<div><small>${l}</small><b>${x ? esc(x.valor) : '—'}</b><em>${x ? 'fabricante (fonte na ficha)' : 'não informado pelo jogo'}</em></div>`; }).join('');
  const im2 = im.id != null ? im : null, f = (im.fillUnits || []).find(x => x.cap > 0 && !/DIESEL|DEF|AIR/.test(x.type));
  return `<div class="opsel"><button data-op="auto" class="${S.opMode === 'auto' ? 'on' : ''}">Automático</button>${Object.entries(OPS).filter(([k]) => k !== 'deslocamento').map(([k, o]) => `<button data-op="${k}" class="${S.opMode === k ? 'on' : ''}" ${compat.includes(k) ? '' : 'disabled title="Incompatível com o equipamento atual"'}>${o.name}</button>`).join('')}</div>
    <div class="card" style="margin-top:10px${compact ? ';background:var(--k)' : ''}"><h3>${esc(im.opName || 'Operação')} <span class="tag">${S.opMode === 'auto' ? 'detectada' : 'escolhida'}</span></h3>
      <div class="metric">${SERVICE_METRICS[grp].map(([l, k]) => `<div><small>${l}</small><b class="num" data-live="${k}"></b></div>`).join('')}${realInfo}</div>
      ${im2 ? `<div class="grp">Comandos do implemento</div>${ctlKeysHTML(im2, im2.id)}` : '<div class="empty">Sem implemento de trabalho.</div>'}
      ${grp === 'colheita' ? `<div class="row" style="margin-top:10px"><button class="btn w" id="svTransfer">Solicitar transbordo</button></div>` : ''}
      ${f && !f.usePerHa && grp !== 'colheita' ? `<div class="field"><label>Taxa de aplicação de ${esc(f.title || f.type)} (L/ha)</label><input type="number" min="0" step="1" id="svRate" value="${(S.rates || {})[f.type] || ''}" placeholder="informe para estimar reabastecimento"><small>O FS25 não informa a taxa deste implemento.</small></div>` : ''}
    </div>`;
}
function bindService(el) {
  $$('[data-op]', el).forEach(b => b.onclick = () => { S.opMode = b.dataset.op; saveSettings(); deriveWorkTool(); render(); if (UI.panel === 'op') openPanel('op'); });
  if ($('#svTransfer', el)) $('#svTransfer', el).onclick = () => Ops.requestTransfer();
  if ($('#svRate', el)) $('#svRate', el).onchange = e => { const f = (T.impl.fillUnits || []).find(x => x.cap > 0 && !/DIESEL|DEF|AIR/.test(x.type)); S.rates = Object.assign({}, S.rates, { [f.type]: +e.target.value || 0 }); saveSettings(); };
  holdBind(el); updateCtls();
}
function renderPlan(el) {
  const r = Planner.result, sel = UI.planSel || 'minTime';
  el.innerHTML = `<div class="card"><h3>Planejamento do talhão <button class="btn sm w" id="plRun">${r ? 'Recalcular' : 'Analisar talhão'}</button></h3>
    ${r ? `<div class="strat">${Object.entries(STRATEGIES).map(([k, s]) => { const b = r.best[k]; return `<button data-st="${k}" class="${k === sel ? 'on' : ''}"><b>${s.name}</b><small>${b.deg != null ? b.deg + '° · ' : 'curvas · '}${b.lines} passadas · ${fmt(b.timeH * 60, 0)} min · ${fmt(b.overlapPct, 1)}% sobrep.</small></button>`; }).join('')}</div>` : '<div class="empty">Analisa ângulos de 0° a 179° numa grade de 1 m com a largura do implemento do jogo, as cabeceiras e as exclusões.</div>'}</div>
    ${r ? (() => { const b = r.best[sel], prm = r.prm; return `<div class="cards c2" style="margin-top:10px"><div class="card"><h3>Simulação antes de executar</h3><div style="height:300px;border-radius:12px;overflow:hidden"><canvas id="planCanvas"></canvas></div>
      <div class="row" style="margin-top:8px"><button class="btn" id="plSim">▶ Simular operação</button><button class="btn w" id="plApply">Aplicar no GPS</button></div></div>
      <div class="card"><h3>${STRATEGIES[sel].name}</h3>${[['Melhor ângulo de trabalho', b.deg != null ? b.deg + '°' : 'curvas de contorno'], ['Passadas', b.lines], ['Manobras', b.turns], ['Distância total', fmt(b.totalKm, 2) + ' km'], ['Tempo estimado', `${Math.floor(b.timeH)} h ${Math.round((b.timeH % 1) * 60)} min`], ['Área útil', fmt(b.fieldHa, 2) + ' ha'], ['Área coberta', `${fmt(b.coveredHa, 2)} ha (${fmt(b.usePct, 1)}%)`], ['Sobreposição prevista', fmt(b.overlapPct, 1) + '%'], ['Combustível estimado', `${fmt(b.fuelL, 0)} L${prm.fuelMeasured ? ' (consumo medido)' : ' (estimado pela potência)'}`], ['Reabastecer diesel?', b.fuelRefill == null ? 'sem dado de tanque' : b.fuelRefill ? 'sim, antes de terminar' : 'não']].map(([a, x]) => `<div class="kv"><span>${a}</span><span class="num">${esc(x)}</span></div>`).join('')}
      ${b.inputs.map(i => `<div class="kv"><span>${esc(i.title)}</span><span>${i.need == null ? 'informe a taxa (L/ha)' : `${fmt(i.need, 0)} L · ${i.refills ? i.refills + ' reabastecimento(s)' : 'sem reabastecer'}`}</span></div>`).join('')}
      <div class="note" style="margin-top:8px">Estimativas do app: velocidade de trabalho ${fmt(prm.work, 0)} km/h, manobra ${fmt(prm.turn, 0)} km/h, raio ${prm.R} m, passada ${fmt(prm.sp, 2)} m.</div></div></div>`; })() : ''}`;
  $('#plRun', el).onclick = () => { $('#plRun', el).textContent = 'Calculando…'; setTimeout(() => { Planner.analyze(); renderPlan(el); }, 30); };
  if (!r) return;
  $$('[data-st]', el).forEach(b => b.onclick = () => { UI.planSel = b.dataset.st; UI.planAnim = null; renderPlan(el); });
  $('#plApply', el).onclick = () => Planner.apply(r.best[sel]); $('#plSim', el).onclick = () => { UI.planAnim = { t0: now(), route: Planner.route(r.best[sel]) }; };
  UI.planAnim = UI.planAnim || null;
}
function drawPlan() {
  const c = $('#planCanvas'); if (!c || !c.offsetParent || !Planner.result) return; const [W, H] = sizeCanvas(c), b = Planner.result.best[UI.planSel || 'minTime'], a = UI.planAnim;
  Map2D.draw(c.getContext('2d'), W, H, Map2D.fit(T.field.poly, W, H, 12), { mini: true, noVehicle: !a, plan: (ctx, px) => {
    ctx.lineWidth = Math.max(px, G.width() * 0.9); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; b.plan.forEach(p => { Map2D.path(ctx, p, false); ctx.stroke(); });
    ctx.lineWidth = 1.2 * px; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; b.plan.forEach(p => { Map2D.path(ctx, p, false); ctx.stroke(); });
    if (a) { const L = Geo.polylineLength(a.route), s = Math.min(L, (now() - a.t0) * L / 12), pts = [], pos = Geo.pointAtS(a.route, s); let acc = 0; for (let i = 0; i < a.route.length - 1 && acc < s; i++) { pts.push(a.route[i]); acc += Geo.dist(a.route[i], a.route[i + 1]); } pts.push(pos);
      ctx.lineWidth = Math.max(px, G.width()); ctx.strokeStyle = 'rgba(165,165,165,0.75)'; Map2D.path(ctx, pts, false); ctx.stroke(); ctx.beginPath(); ctx.arc(pos[0], pos[1], 5 * px, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  } });
}
function renderAuto(el) {
  const p = Auto.active(), ed = Auto.profiles.find(x => x.id === UI.autoEdit) || p || Auto.profiles[0];
  const stepOpts = Object.entries(STEP_TYPES).map(([k, s]) => `<option value="${k}">${s.kind === 'wait' ? 'Esperar: ' : 'Ação: '}${s.name}</option>`).join('');
  el.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn stop" style="flex:1" id="auStop">INTERROMPER AUTOMAÇÃO</button></div>
    <div class="card"><h3>Em execução</h3><div class="kv"><span>Perfil ativo</span><span>${p ? esc(p.name) : 'nenhum'}</span></div>
      ${Auto.run ? Auto.run.profile.sequence.steps.map((s, i) => `<div class="step ${i < Auto.run.i ? 'done' : i === Auto.run.i ? 'cur' : ''}"><span class="n">${i + 1}</span><span class="t">${esc(STEP_TYPES[s.t].name)}${s.p != null ? ` (${esc(s.p)})` : ''}</span></div>`).join('') : '<div class="empty">Nenhuma sequência rodando. Ela dispara sozinha ao se aproximar da cabeceira com o piloto ligado.</div>'}
      <div class="row" style="margin-top:8px"><button class="btn" id="auRun">Iniciar sequência agora</button></div></div>
    <div class="card" style="margin-top:10px"><h3>Perfis <button class="btn sm" id="auNew">+ Novo perfil</button></h3><div class="chips">${Auto.profiles.map(x => `<button class="chip ${x.id === ed.id ? 'on' : ''}" data-ped="${x.id}">${esc(x.name)}${x === p ? ' ●' : ''}</button>`).join('')}</div></div>
    <div class="card" style="margin-top:10px"><h3>Editar: ${esc(ed.name)}</h3>
      <div class="field"><label>Nome</label><input type="text" id="auName" value="${esc(ed.name)}"></div>
      <div class="trow"><span>Perfil habilitado</span><label class="tg"><input type="checkbox" id="auOn" ${ed.enabled ? 'checked' : ''}><span></span></label></div>
      <div class="grp">Vale para</div>
      <div class="field"><label>Máquina</label><select id="scM"><option value="">Qualquer</option>${T.vehicle ? `<option value="${esc(Equip.keyOf(T.vehicle))}" ${ed.scope.machine === Equip.keyOf(T.vehicle) ? 'selected' : ''}>${esc(T.vehicle.name)}</option>` : ''}</select></div>
      <div class="field"><label>Implemento</label><select id="scI"><option value="">Qualquer</option>${T.impl.key ? `<option value="${esc(T.impl.key)}" ${ed.scope.implement === T.impl.key ? 'selected' : ''}>${esc(T.impl.name)}</option>` : ''}</select></div>
      <div class="field"><label>Cultura</label><input type="text" id="scC" value="${esc(ed.scope.crop || '')}" placeholder="ex.: SOYBEAN (vazio = qualquer)"></div>
      <div class="field"><label>Talhão</label><select id="scF"><option value="">Qualquer</option><option value="${T.field.id}" ${String(ed.scope.field) === String(T.field.id) ? 'selected' : ''}>${esc(T.fieldId)}</option></select></div>
      <div class="grp">Sequência de cabeceira</div><div class="trow"><span>Sequência ativa</span><label class="tg"><input type="checkbox" id="sqOn" ${ed.sequence.enabled ? 'checked' : ''}><span></span></label></div>
      ${ed.sequence.steps.map((s, i) => { const d = STEP_TYPES[s.t]; return `<div class="step"><span class="n">${i + 1}</span><span class="t"><span class="k">${d.kind === 'wait' ? 'esperar' : 'ação'}</span><br>${esc(d.name)}</span>${d.param ? `<input data-sp="${i}" ${d.param[0] === 'text' ? 'type="text" style="width:140px"' : 'type="number"'} value="${esc(s.p != null ? s.p : d.param[2])}" aria-label="${esc(d.param[1])}"><small class="mut">${d.param[1]}</small>` : ''}<button class="btn sm" data-up="${i}" aria-label="Subir">↑</button><button class="btn sm" data-del="${i}" aria-label="Remover">✕</button></div>`; }).join('')}
      <div class="row"><select id="sqAdd" style="flex:1">${stepOpts}</select><button class="btn sm w" id="sqAddB">Adicionar passo</button></div>
      <div class="grp">Condições automáticas</div>
      ${ed.rules.map((r, i) => { const d = RULE_TYPES[r.t]; return `<div class="card" style="background:var(--k);margin-bottom:6px;padding:10px"><div class="trow" style="padding:0 0 6px"><b style="font-size:14px">${d.name}</b><label class="tg"><input type="checkbox" data-ron="${i}" ${r.on ? 'checked' : ''}><span></span></label></div>
        ${d.param ? `<div class="row"><span class="mut">Limite</span><input type="number" data-rp="${i}" value="${r.p}" style="width:90px"><span class="mut">${d.param[1]}</span></div>` : ''}
        <div class="chips" style="margin-top:6px">${Object.entries(RULE_ACTIONS).map(([k, l]) => `<button class="chip ${r.a.includes(k) ? 'on' : ''}" data-ra="${i}|${k}">${l}</button>`).join('')}</div></div>`; }).join('')}
      <div class="row" style="margin-top:8px"><button class="btn" id="auDup">Duplicar</button>${Auto.profiles.length > 1 ? '<button class="btn" id="auDel">Excluir perfil</button>' : ''}<button class="btn" id="auReset">Restaurar padrão</button></div></div>
    <div class="card" style="margin-top:10px"><h3>Registro da automação</h3>${Auto.log.slice(0, 15).map(l => `<div class="kv"><span>${new Date(l.at).toLocaleTimeString('pt-BR')}</span><span>${esc(l.t)}</span></div>`).join('') || '<div class="empty">Sem eventos.</div>'}</div>`;
  const save = () => { Auto.save(); };
  $('#auStop', el).onclick = () => Auto.stopAll(); $('#auRun', el).onclick = () => Auto.startSequence('manual');
  $('#auNew', el).onclick = () => { const n = DEFAULT_PROFILE(); n.id = 'p' + Date.now(); n.name = 'Novo perfil'; n.scope.implement = T.impl.key || null; Auto.profiles.push(n); UI.autoEdit = n.id; save(); renderAuto(el); };
  $$('[data-ped]', el).forEach(b => b.onclick = () => { UI.autoEdit = b.dataset.ped; renderAuto(el); });
  $('#auName', el).onchange = e => { ed.name = e.target.value || 'Perfil'; save(); }; $('#auOn', el).onchange = e => { ed.enabled = e.target.checked; save(); };
  $('#scM', el).onchange = e => { ed.scope.machine = e.target.value || null; save(); }; $('#scI', el).onchange = e => { ed.scope.implement = e.target.value || null; save(); };
  $('#scC', el).onchange = e => { ed.scope.crop = e.target.value.trim(); save(); }; $('#scF', el).onchange = e => { ed.scope.field = e.target.value || null; save(); };
  $('#sqOn', el).onchange = e => { ed.sequence.enabled = e.target.checked; save(); };
  $$('[data-sp]', el).forEach(i => i.onchange = () => { const s = ed.sequence.steps[+i.dataset.sp]; s.p = i.type === 'number' ? +i.value : i.value; save(); });
  $$('[data-up]', el).forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) { const a = ed.sequence.steps; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); renderAuto(el); } });
  $$('[data-del]', el).forEach(b => b.onclick = () => { ed.sequence.steps.splice(+b.dataset.del, 1); save(); renderAuto(el); });
  $('#sqAddB', el).onclick = () => { const t = $('#sqAdd', el).value, d = STEP_TYPES[t]; ed.sequence.steps.push(d.param ? { t, p: d.param[2] } : { t }); save(); renderAuto(el); };
  $$('[data-ron]', el).forEach(c => c.onchange = () => { ed.rules[+c.dataset.ron].on = c.checked; save(); }); $$('[data-rp]', el).forEach(c => c.onchange = () => { ed.rules[+c.dataset.rp].p = +c.value; save(); });
  $$('[data-ra]', el).forEach(b => b.onclick = () => { const [i, k] = b.dataset.ra.split('|'), r = ed.rules[+i]; r.a = r.a.includes(k) ? r.a.filter(x => x !== k) : r.a.concat(k); save(); b.classList.toggle('on'); });
  $('#auDup', el).onclick = () => { const n = JSON.parse(JSON.stringify(ed)); n.id = 'p' + Date.now(); n.name = ed.name + ' (cópia)'; Auto.profiles.push(n); UI.autoEdit = n.id; save(); renderAuto(el); };
  if ($('#auDel', el)) $('#auDel', el).onclick = () => { confirmUI('Excluir este perfil?', () => { Auto.profiles = Auto.profiles.filter(x => x !== ed); UI.autoEdit = null; save(); renderAuto(el); }); };
  $('#auReset', el).onclick = () => { const d = DEFAULT_PROFILE(); Object.assign(ed, { sequence: d.sequence, rules: d.rules }); save(); renderAuto(el); };
}
function renderFields(el) {
  const f = T.field.poly, st = Coverage.stats();
  el.innerHTML = `<div class="cards c2"><div class="card"><h3>${esc(T.fieldId)} <span class="tag">${{ sim: 'simulador', jogo: 'do FS25', gravado: 'gravado' }[T.field.source] || T.field.source}</span></h3>
      ${[['Área total', fmt(Math.abs(Geo.area(f)) / 1e4, 2) + ' ha'], ['Área útil (sem cabeceira)', G.inner ? fmt(Math.abs(Geo.area(G.inner)) / 1e4, 2) + ' ha' : '—'], ['Área de trabalho (sem exclusões)', fmt(st.fieldHa, 2) + ' ha'], ['Perímetro', fmt(Geo.perimeter(f), 0) + ' m'], ['Concluído', fmt(st.pct, 1) + '%']].map(([a, b]) => `<div class="kv"><span>${a}</span><span class="num">${b}</span></div>`).join('')}
      <div class="row" style="margin-top:10px"><button class="btn sm" id="fRec">${G.recording && G.recordKind === 'field' ? '■ Aplicar contorno' : 'Gravar contorno dirigindo'}</button><button class="btn sm" id="fReset">Recarregar do jogo</button><button class="btn sm" id="fZero">Zerar cobertura</button></div></div>
    <div class="card"><h3>Áreas de exclusão</h3>${G.exclusions.map(z => `<div class="kv"><span>${esc(z.name)} · ${fmt(Math.abs(Geo.area(z.poly)), 0)} m²</span><span><button class="btn sm" data-rx="${z.id}">Remover</button></span></div>`).join('') || '<div class="empty">Nenhuma. Seções desligam sobre elas e a área não conta no progresso.</div>'}
      <div class="row" style="margin-top:8px"><button class="btn sm w" id="exTap">Desenhar no mapa</button><button class="btn sm" id="exRec">${G.recording && G.recordKind === 'exclusion' ? '■ Aplicar' : 'Contornar dirigindo'}</button></div></div>
    <div class="card"><h3>Promontórios e reentrâncias</h3>${G.reflex.map((r, i) => `<div class="kv"><span>Reentrância ${i + 1}</span><span class="num">${fmt(r.ang, 0)}°</span></div>`).join('') || '<div class="empty">Contorno regular.</div>'}<div class="note" style="margin-top:8px">Geram o aviso “área irregular à frente”; o controle de seções evita aplicar duas vezes ao contorná-los.</div></div>
    <div class="card"><h3>Marcações <button class="btn sm" id="mkAdd">+ Marcar aqui</button></h3>${G.markers.map(m => `<div class="kv"><span>${MARKER_TYPES[m.type].icon} ${esc(m.label)}</span><span><button class="btn sm" data-rmk="${m.id}">Remover</button></span></div>`).join('') || '<div class="empty">Nenhuma.</div>'}</div></div>`;
  $('#fRec', el).onclick = () => { if (G.recording) G.stopRecording(); else G.startRecording('field'); renderFields(el); };
  $('#fReset', el).onclick = () => { if (S.source === 'sim') G.setField(SimGame.FIELD.map(p => p.slice()), 'sim'); else Link.fieldSig = null; toast('Contorno recarregado'); renderFields(el); };
  $('#fZero', el).onclick = () => { confirmUI('Zerar a cobertura do talhão?', () => { Coverage.init(T.field.poly, G.exclusions); G.passes = []; G.lastPct = 0; toast('Cobertura zerada'); }); };
  $$('[data-rx]', el).forEach(b => b.onclick = () => { G.removeExclusion(+b.dataset.rx); renderFields(el); });
  $('#exTap', el).onclick = () => startDraw('excl'); $('#exRec', el).onclick = () => { if (G.recording) G.stopRecording(); else G.startRecording('exclusion'); renderFields(el); };
  $('#mkAdd', el).onclick = markSheet; $$('[data-rmk]', el).forEach(b => b.onclick = () => { G.removeMarker(+b.dataset.rmk); renderFields(el); });
}
function renderCentral(el) {
  const fleet = Ops.fleet(), orders = Ops.snap.orders || [], tr = Ops.snap.transfers || [], mgr = Ops.role() === 'manager', ops = Ops.operators();
  el.innerHTML = `<div class="row" style="margin-bottom:8px"><span class="tag ${mgr ? 'w' : ''}">${mgr ? 'Gerente' : 'Operador'}</span><span class="mut" style="font-size:12.5px">${S.source === 'sim' ? 'Simulador: frota demonstrativa e ordens só neste aparelho.' : Link.hello && (Link.hello.central || Link.hello.upstream) ? 'Conectado à central da fazenda.' : 'Sem central configurada: mostrando máquinas da sua fazenda vistas pelo jogo.'}</span></div>
    <div class="cards c2"><div class="card"><h3>Mapa da frota</h3><div style="height:320px;border-radius:12px;overflow:hidden"><canvas id="fleetCanvas"></canvas></div></div>
    <div class="card"><h3>Máquinas</h3>${fleet.map(f => `<div class="eq" style="margin-bottom:6px"><span class="th">${(() => { const e = f.photoKey && Equip.lib[f.photoKey], p = e && e.photos && e.photos[0]; return p ? `<img src="${esc(p.data || Link.imgUrl(p.file))}" alt="">` : svg('maq'); })()}</span><span class="tx"><b>${esc(f.machine || f.name)}</b><small>${esc(f.operator || 'sem operador')} · ${esc(f.implement || 'sem implemento')}<br>${esc(f.op || f.status || '—')} · ${fmt(f.speed, 0)} km/h · talhão ${esc(f.fieldId != null ? f.fieldId : '—')} · ${f.progress != null ? fmt(f.progress, 0) + '%' : ''} ${f.area != null ? fmt(f.area, 1) + ' ha' : ''}${f.fuel != null && f.fuel < 0.2 ? ' · <b>ABASTECER</b>' : ''}${f.fill != null ? ' · carga ' + fmt(f.fill * 100, 0) + '%' : ''}</small></span></div>`).join('') || '<div class="empty">Nenhuma outra máquina.</div>'}
      <div class="note">Controle direto só pelo operador pareado na própria máquina; a central distribui ordens e coordena o apoio.</div></div></div>
    <div class="card" style="margin-top:10px"><h3>Transbordo e apoio <button class="btn sm w" id="ctReq">Solicitar transbordo</button></h3>${tr.map(t => `<div class="kv"><span>${esc(t.id)} · ${esc(t.from)} · ${esc(t.machine || '')} ${t.fill != null ? '· ' + fmt(t.fill * 100, 0) + '%' : ''}</span><span>${esc(t.status)}${t.by && t.status !== 'aberta' ? ' (' + esc(t.by) + ')' : ''} ${t.status === 'aberta' && t.from !== S.operator ? `<button class="btn sm w" data-tr="${t.id}|a caminho">Aceitar</button>` : ''}${t.status === 'a caminho' ? `<button class="btn sm" data-tr="${t.id}|concluída">Concluir</button>` : ''}</span></div>`).join('') || '<div class="empty">Sem solicitações.</div>'}</div>
    <div class="card" style="margin-top:10px"><h3>Ordens de serviço</h3>${orders.map(o => `<div class="kv"><span><b>${esc(o.id)}</b> · ${esc(o.op)} · talhão ${esc(o.field)} · ${esc(o.operator === '*' ? 'todos' : o.operator)}${o.notes ? '<br><small class="mut">' + esc(o.notes) + '</small>' : ''}</span><span>${esc(o.status)} ${(o.operator === S.operator || o.operator === '*') ? `${o.status === 'enviada' ? `<button class="btn sm w" data-os="${o.id}|aceita">Aceitar</button>` : ''}${o.status === 'aceita' ? `<button class="btn sm" data-os="${o.id}|em execução">Iniciar</button>` : ''}${o.status === 'em execução' ? `<button class="btn sm" data-os="${o.id}|concluída">Concluir</button>` : ''}` : ''}</span></div>`).join('') || '<div class="empty">Nenhuma ordem.</div>'}
      ${mgr ? `<div class="grp">Nova ordem</div><div class="cards c2"><div class="field"><label>Talhão</label><input type="text" id="osF" value="${esc(T.field.id)}"></div><div class="field"><label>Operação</label><select id="osO">${Object.values(OPS).map(o => `<option>${o.name}</option>`).join('')}</select></div>
      <div class="field"><label>Operador</label><select id="osP"><option value="*">Todos</option>${ops.map(o => `<option>${esc(o)}</option>`).join('')}</select></div><div class="field"><label>Instruções</label><input type="text" id="osN" placeholder="ex.: ângulo 90°, 2 passadas de cabeceira"></div></div><button class="btn w" id="osSend">Enviar ordem</button>` : ''}</div>`;
  $('#ctReq', el).onclick = () => Ops.requestTransfer(); $$('[data-tr]', el).forEach(b => b.onclick = () => { const [id, s] = b.dataset.tr.split('|'); Ops.setTransfer(id, s); });
  $$('[data-os]', el).forEach(b => b.onclick = () => { const [id, s] = b.dataset.os.split('|'); Ops.setOrder(id, s); });
  if ($('#osSend', el)) $('#osSend', el).onclick = async () => { await Ops.order({ field: $('#osF', el).value, op: $('#osO', el).value, operator: $('#osP', el).value, notes: $('#osN', el).value }); renderCentral(el); };
}
function drawFleet() { const c = $('#fleetCanvas'); if (!c || !c.offsetParent) return; const [W, H] = sizeCanvas(c), fl = Ops.fleet(), pts = [...(T.field.poly || []), ...fl.map(f => [f.x, f.z])]; if (T.vehicle) pts.push([T.vehicle.x, T.vehicle.z]); Map2D.draw(c.getContext('2d'), W, H, Map2D.fit(pts, W, H, 30), { fleet: fl, noLines: true }); }
function renderReports(el) {
  const s = Reports.summary(), list = Store.get('sessions', []);
  el.innerHTML = `<div class="cards c2"><div class="card"><h3>Sessão atual <button class="btn sm w" id="rpSave">Salvar operação</button></h3>
      ${[['Máquina', s.machine], ['Operação', s.op], ['Área trabalhada', fmt(s.ha, 2) + ' ha'], ['Concluído', fmt(s.pct, 1) + '%'], ['Tempo em operação', fmt(s.workMin, 1) + ' min'], ['Eficiência do operador', s.eff != null ? s.eff + '/100' : '—'], ['Sobreposição média', fmt(s.overlapPct, 1) + '%'], ['Falhas', fmt(s.gapM2, 0) + ' m²'], ['Combustível', s.fuelL != null ? fmt(s.fuelL, 1) + ' L' : 'não informado'], ['Velocidade média', fmt(s.avgSpd, 1) + ' km/h'], ['Produtividade', fmt(s.prod, 2) + ' ha/h'], ['Distância', fmt(s.dist, 2) + ' km']].map(([a, b]) => `<div class="kv"><span>${a}</span><span class="num">${esc(b)}</span></div>`).join('')}</div>
    <div class="card"><h3>Replay do trabalho</h3><div style="height:260px;border-radius:12px;overflow:hidden"><canvas id="replayCanvas"></canvas></div><div class="row" style="margin-top:8px"><button class="btn sm" id="rpPlay">▶ Reproduzir</button><input type="range" id="rpScrub" min="0" max="1000" value="1000" style="flex:1"></div>
      <div class="mut" style="font-size:12px">Traço grosso branco: desvio &lt; 5 cm · médio cinza: &lt; 15 cm · tracejado: maior · fino escuro: implemento levantado.</div></div>
    <div class="card"><h3>Passadas avaliadas</h3><div style="overflow:auto"><table class="tbl"><tr><th>#</th><th>Tipo</th><th>Desvio</th><th>Vel.</th><th>Sobrep.</th><th>Nota</th><th>Análise</th></tr>${G.passes.slice(0, 20).map(p => `<tr><td class="num">${p.k}</td><td>${p.kind}</td><td class="num">${fmt(p.mabs * 100, 1)} cm</td><td class="num">${fmt(p.spd, 1)}</td><td class="num">${fmt(p.ov, 1)}%</td><td class="num"><b>${p.score}</b></td><td>${p.issues.join(', ') || 'ótima'}</td></tr>`).join('') || '<tr><td colspan="7" class="mut">Complete passadas com o piloto.</td></tr>'}</table></div></div>
    <div class="card"><h3>Operações salvas</h3>${list.map((x, i) => `<div class="eq" style="margin-bottom:6px"><span class="th">${x.thumb ? `<img src="${x.thumb}" alt="">` : ''}</span><span class="tx"><b>${esc(x.op || 'Operação')} · ${esc(x.field)}</b><small>${new Date(x.at).toLocaleString('pt-BR')} · ${fmt(x.ha, 2)} ha · ${fmt(x.pct, 0)}% · efic. ${x.eff != null ? x.eff : '—'}</small></span><button class="btn sm" data-rp="${i}">Replay</button><button class="btn sm" data-rd="${i}">✕</button></div>`).join('') || '<div class="empty">Nenhuma.</div>'}</div></div>`;
  $('#rpSave', el).onclick = () => { Reports.save(); renderReports(el); };
  $('#rpPlay', el).onclick = () => { UI.replay = UI.replay || { data: null }; UI.replay.playing = !UI.replay.playing; if (UI.replay.playing && (UI.replay.pos || 1) >= 1) UI.replay.pos = 0; };
  $('#rpScrub', el).oninput = e => { UI.replay = UI.replay || {}; UI.replay.pos = e.target.value / 1000; UI.replay.playing = false; };
  $$('[data-rp]', el).forEach(b => b.onclick = () => { const x = list[+b.dataset.rp]; UI.replay = { data: { poly: x.poly, track: x.track.map(p => ({ x: p[0], z: p[1], xte: p[2], w: p[3] })) }, pos: 0, playing: true }; });
  $$('[data-rd]', el).forEach(b => b.onclick = () => { list.splice(+b.dataset.rd, 1); Store.set('sessions', list); renderReports(el); });
}
function drawReplay(dt) {
  const c = $('#replayCanvas'); if (!c || !c.offsetParent) return; const [W, H] = sizeCanvas(c), r = UI.replay || (UI.replay = { pos: 1 }), data = r.data || { poly: T.field.poly, track: G.track }, tr = data.track;
  if (r.playing && tr.length) { r.pos = Math.min(1, (r.pos || 0) + dt / Math.max(8, tr.length / 60)); if (r.pos >= 1) r.playing = false; const sc = $('#rpScrub'); if (sc) sc.value = r.pos * 1000; }
  const N = Math.floor(tr.length * (r.pos == null ? 1 : r.pos));
  Map2D.draw(c.getContext('2d'), W, H, Map2D.fit(data.poly, W, H, 14), { mini: true, noLines: true, poly: data.poly, replay: (ctx, px) => {
    for (let i = 1; i < N; i++) { const a = tr[i - 1], b = tr[i], e = Math.abs(b.xte); ctx.beginPath(); ctx.moveTo(a.x, a.z); ctx.lineTo(b.x, b.z); ctx.strokeStyle = !b.w ? '#3a3a3a' : e < 0.05 ? '#fff' : e < 0.15 ? '#A5A5A5' : '#fff'; ctx.lineWidth = (!b.w ? 1 : e < 0.05 ? 2.6 : 1.8) * px; ctx.setLineDash(b.w && e >= 0.15 ? [3 * px, 3 * px] : []); ctx.stroke(); }
    ctx.setLineDash([]); if (N > 0) { const p = tr[N - 1]; ctx.beginPath(); ctx.arc(p.x, p.z, 5 * px, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  } });
}
function renderDiag(el) {
  const d = Diag.run();
  el.innerHTML = `<div class="card"><h3>Diagnóstico agora <span class="mut" style="text-transform:none;letter-spacing:0">atualiza sozinho</span></h3>${d.map((x, i) => `<div class="diag ${x.sev}"><b>${esc(x.title)}</b><span class="tag ${x.source === 'telemetria' ? 'w' : 'dash'}">${x.source === 'telemetria' ? 'confirmado pela telemetria' : 'estimativa do assistente'}</span><p>Causa: ${esc(x.cause)}</p><p>Correção: ${esc(x.fix)}</p>${x.action ? `<button class="btn sm w" data-da="${i}">${esc(x.action[0])}</button>` : ''}</div>`).join('') || '<div class="empty">Nenhum problema detectado.</div>'}</div>`;
  $$('[data-da]', el).forEach(b => b.onclick = () => d[+b.dataset.da].action[1]());
}

/* =============================== RÁDIO =============================== */
function renderPX(el) {
  const ops = Ops.operators();
  el.innerHTML = `<div class="cards c2"><div class="radio"><div class="lcd" id="pxLcd"><div class="meta"><span id="pxMode">RX</span><span>${S.source === 'bridge' ? (Link.connected ? 'REDE' : 'SEM REDE') : 'LOCAL'}</span></div><div class="ch">${esc(PX.channels[PX.ch].toUpperCase())}</div><div class="meta"><span id="pxWho">${PX.direct ? 'INDIVIDUAL → ' + esc(PX.direct) : 'COLETIVO'}</span><span>${PX.monitorAll ? 'MONITOR TODOS' : 'CH ' + (PX.ch + 1)}</span></div><div class="smeter" id="pxMeter">${'<i></i>'.repeat(16)}</div></div>
      <div class="chs">${PX.channels.map((c, i) => `<button data-ch="${i}" class="${i === PX.ch ? 'on' : ''}">${c}</button>`).join('')}</div>
      <div class="field"><label>Destino</label><select id="pxTo"><option value="">Coletivo (canal todo)</option>${ops.map(o => `<option ${PX.direct === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>
      <div class="trow"><span>Monitorar todos os canais</span><label class="tg"><input type="checkbox" id="pxMon" ${PX.monitorAll ? 'checked' : ''}><span></span></label></div>
      <div class="field"><label>Volume <output>${Math.round(PX.volume * 100)}%</output></label><input type="range" id="pxVol" min="0" max="1" step="0.05" value="${PX.volume}"></div>
      <div class="field"><label>Ganho do microfone <output>${fmt(PX.gain, 1)}×</output></label><input type="range" id="pxGain" min="0.2" max="3" step="0.1" value="${PX.gain}"></div>
      ${fields(['radioFx'])}<button class="ptt" id="ptt">PRESSIONE PARA FALAR</button></div>
    <div class="card"><h3>Solicitar apoio</h3><div class="chips">${[['transbordo', 'Transbordo'], ['abastecimento', 'Abastecimento'], ['insumos', 'Insumos'], ['mecanico', 'Mecânico'], ['geral', 'Apoio geral']].map(([k, l]) => `<button class="chip" data-sup="${k}">${l}</button>`).join('')}</div>
      <h3 style="margin-top:14px">Mensagens rápidas</h3><div class="qm">${['Linha alinhada, iniciando passada.', 'Cabeceira, manobrando.', 'Parada técnica — 10 minutos.', 'Operação concluída neste talhão.', 'Atenção: obstáculo marcado no mapa.', 'Positivo, entendido.'].map(q => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <h3 style="margin-top:14px">Histórico <button class="btn sm" id="pxClr">Limpar</button></h3><div class="log" id="pxLog"></div></div></div>`;
  $$('[data-ch]', el).forEach(b => b.onclick = () => { PX.ch = +b.dataset.ch; Store.set('pxch', PX.ch); Snd.tone(900, 0.04); renderPX(el); });
  $('#pxTo', el).onchange = e => { PX.direct = e.target.value || null; renderPX(el); }; $('#pxMon', el).onchange = e => { PX.monitorAll = e.target.checked; renderPX(el); };
  $('#pxVol', el).oninput = e => { PX.volume = +e.target.value; e.target.previousElementSibling.querySelector('output').textContent = Math.round(PX.volume * 100) + '%'; };
  $('#pxGain', el).oninput = e => { PX.gain = +e.target.value; e.target.previousElementSibling.querySelector('output').textContent = fmt(PX.gain, 1) + '×'; };
  bindSettings(el); const p = $('#ptt', el); p.addEventListener('pointerdown', e => { e.preventDefault(); PX.pttDown(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => p.addEventListener(ev, () => PX.pttUp()));
  $$('[data-sup]', el).forEach(b => b.onclick = () => PX.support(b.dataset.sup)); $$('[data-q]', el).forEach(b => b.onclick = () => PX.sendText(b.dataset.q));
  $('#pxClr', el).onclick = () => { PX.history = []; renderPXLog(); }; renderPXLog(); updatePTT();
}
function renderPXLog() {
  const el = $('#pxLog'); if (!el) return; el.innerHTML = PX.history.length ? '' : '<div class="empty">Sem comunicações.</div>';
  PX.history.slice(0, 60).forEach(m => { const d = document.createElement('div'); d.className = 'msg' + (m.me ? ' me' : '') + (m.sys ? ' sys' : '');
    d.innerHTML = `<header><span></span><time>${new Date(m.ts).toLocaleTimeString('pt-BR').slice(0, 5)} · ${esc(PX.channels[m.ch] || '')}${m.to ? ' · individual' : ''}</time></header>`;
    d.querySelector('header span').textContent = m.from + (m.machine ? ' · ' + m.machine : '') + (m.kind === 'support' ? ' · APOIO' : ''); if (m.text) d.appendChild(document.createTextNode(m.text));
    if (m.audio) { const a = document.createElement('audio'); a.controls = true; a.src = m.audio; d.appendChild(a); } el.appendChild(d); });
}
function updatePTT() { const l = $('#pxLcd'), p = $('#ptt'); if (!l) return; const rx = PX.rxNow; l.classList.toggle('tx', PX.tx); p.classList.toggle('tx', PX.tx); p.textContent = PX.tx ? 'TRANSMITINDO…' : 'PRESSIONE PARA FALAR'; $('#pxMode').textContent = PX.tx ? `TX · ${S.operator}` : rx ? `RX · ${rx.from}${rx.machine ? ' · ' + rx.machine : ''}` : 'RX'; }
Bus.on('px', renderPXLog); Bus.on('ptt', updatePTT);
function renderAI(el) {
  el.innerHTML = `<div class="card"><h3>Assistente agrícola (texto e voz)</h3><div class="chat" id="chat"></div>
    <div class="chips" style="margin:10px 0">${['Levantar plantadeira', 'Acender faróis traseiros', 'Configurar velocidade de trabalho para 12 quilômetros por hora', 'Quanto falta para terminar o talhão?', 'Qual é a quantidade de sementes restante?', 'Calcular o melhor ângulo de trabalho', 'Iniciar sequência de cabeceira', 'Diagnóstico'].map(c => `<button class="chip" data-ask="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="row"><input type="text" id="chatIn" placeholder="Digite ou toque no microfone" style="flex:1"><button class="btn" id="chatMic" aria-label="Falar">🎙</button><button class="btn w" id="chatSend">Enviar</button></div>
    <div class="note" style="margin-top:8px">Comandos que interrompem a operação pedem confirmação. O assistente só responde com dados que o jogo informa.</div></div>`;
  const send = () => { const v = $('#chatIn').value.trim(); if (v) { Assistant.ask(v); $('#chatIn').value = ''; } };
  $('#chatSend', el).onclick = send; $('#chatIn', el).onkeydown = e => { if (e.key === 'Enter') send(); }; $$('[data-ask]', el).forEach(b => b.onclick = () => Assistant.ask(b.dataset.ask));
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  $('#chatMic', el).onclick = () => { if (!SR) return toast('Reconhecimento de voz indisponível neste navegador', 'warn'); try { const r = new SR(); r.lang = 'pt-BR'; r.onresult = e => Assistant.ask(e.results[0][0].transcript, true); r.onerror = () => toast('Não entendi, tente de novo', 'warn'); r.start(); toast('Ouvindo…'); } catch (e) { toast('Microfone indisponível', 'warn'); } };
  renderChat();
}
function renderChat() { const el = $('#chat'); if (!el) return; el.innerHTML = ''; Assistant.log.slice(-40).forEach(m => { const d = document.createElement('div'); d.className = 'msg ' + (m.who === 'me' ? 'me' : ''); d.textContent = m.text;
  if (m.actions && m.actions.length) { const r = document.createElement('div'); r.className = 'row'; m.actions.forEach(([l, fn]) => { const b = document.createElement('button'); b.className = 'btn sm w'; b.textContent = l; b.onclick = () => { fn(); b.disabled = true; }; r.appendChild(b); }); d.appendChild(r); } el.appendChild(d); }); el.scrollTop = el.scrollHeight; }
Bus.on('chat', renderChat);

/* =============================== MENU =============================== */
function renderConn(el) {
  const h = Link.hello;
  el.innerHTML = `<div class="cards c2"><div class="card"><h3>Conexão</h3>${fields(['source', 'bridgeUrl', 'operator', 'telemetryHz'])}
      <div class="kv"><span>Estado</span><span data-live="lat"></span></div>${S.source === 'bridge' ? `<div class="kv"><span>Pareamento</span><span>${Link.token ? 'pareado' + (h ? ` · ${h.role === 'manager' ? 'gerente' : 'operador'} · serviço ${esc(h.bridge)}` : '') : 'não pareado'}</span></div>` : ''}
      ${S.source === 'bridge' ? `<div class="field"><label>PIN mostrado na janela do serviço no PC</label><input type="password" inputmode="numeric" id="pin" maxlength="6" placeholder="••••••"><button class="btn w" id="pairB" style="margin-top:6px">Parear este aparelho</button>${Link.token ? '<button class="btn" id="unpair" style="margin-top:6px">Esquecer pareamento</button>' : ''}</div>` : ''}</div>
    <div class="card"><h3>Recursos do serviço</h3>${S.source === 'bridge' && h ? [['Versão', h.version], ['Central de operações', h.central ? 'esta é a central' : h.upstream ? 'conectado a uma central' : 'não configurada'], ['Ficha técnica pela internet', h.lookup.anthropic ? 'configurada' : 'sem chave (anthropicKey)'], ['Fotos e manuais pela internet', h.lookup.brave ? 'configurado' : 'sem chave (braveKey)'], ['Imagem do catálogo do jogo', h.gameImages ? 'pasta de mods definida' : '—']].map(([a, b]) => `<div class="kv"><span>${a}</span><span>${esc(b)}</span></div>`).join('') : '<div class="empty">No simulador tudo roda neste aparelho. Para o jogo: instale o mod, abra o serviço no PC e escolha “Farming Simulator 25”.</div>'}</div></div>`;
  bindSettings(el);
  if ($('#pairB', el)) $('#pairB', el).onclick = async () => { try { await Link.pair($('#pin', el).value.trim()); toast('Aparelho pareado'); renderConn(el); } catch (e) { toast(e.message, 'warn'); } };
  if ($('#unpair', el)) $('#unpair', el).onclick = () => { Link.token = null; Store.set('token', null); Link.stop(); renderConn(el); };
}
function renderLib(el) {
  const items = Object.values(Equip.lib).sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  el.innerHTML = `<div class="card"><h3>Biblioteca de equipamentos <span class="tag">${items.length}</span></h3><div class="note" style="margin-bottom:10px">Tudo que o jogo reconhece entra aqui automaticamente (jogo base, DLCs e MODs). Fotos e consultas ficam salvas para não repetir buscas.</div>
    ${items.map(e => { const g = e.game || {}, p = (e.photos || [])[0]; return `<button class="eq" data-equip="${esc(e.key)}" style="margin-bottom:6px"><span class="th">${p ? `<img src="${esc(p.data || Link.imgUrl(p.file))}" alt="">` : svg('maq')}</span><span class="tx"><b>${esc(g.name || e.key)}</b><small>${esc(g.brand || '')} ${esc(g.model || '')} · ${esc(g.category || '')}${g.mod ? ' · MOD' : ''}${g.sim ? ' · simulador' : ''}<br>${(e.photos || []).length} foto(s) · ${e.lookups && e.lookups.anthropic ? 'ficha consultada' : 'sem ficha'} · visto ${e.lastSeen ? new Date(e.lastSeen).toLocaleDateString('pt-BR') : '—'}</small></span></button>`; }).join('') || '<div class="empty">Vazia.</div>'}</div>`;
}
function renderSettings(el) {
  el.innerHTML = `<div class="cards c2"><details class="card" open><summary>Piloto e manobras</summary>${fields(['pilotMode', 'lookahead', 'sensitivity', 'turnStyle', 'turnRadius', 'headlandPasses', 'headlandOrder', 'firstPass', 'workSide'])}</details>
    <details class="card"><summary>Largura e alinhamento</summary>${fields(['effWidthPct', 'overlapTol', 'offset', 'offsetStep', 'safety'])}</details>
    <details class="card"><summary>Automação de implemento</summary>${fields(['autoLift', 'sectionControl', 'autoSpeed', 'headlandAssist', 'workSpeed', 'turnSpeed', 'speedLimit'])}</details>
    <details class="card"><summary>Visual e cobertura</summary>${fields(['appTheme', 'consoleAccent', 'showOverlap', 'showGaps', 'mapUp', 'night'])}</details>
    <details class="card"><summary>Sons, alarmes e voz</summary>${fields(['sounds', 'alarms', 'vibration', 'pxSystem', 'pxVoice', 'radioFx'])}</details>
    <details class="card"><summary>Idioma e unidades</summary>${fields(['lang', 'units'])}</details>
    <div class="card"><h3>Dados</h3><div class="row"><button class="btn sm" id="stReset">Restaurar padrões</button><button class="btn sm" id="stLib">Limpar biblioteca local</button></div></div></div>`;
  bindSettings(el);
  $('#stReset', el).onclick = () => { confirmUI('Restaurar todas as configurações?', () => { Object.assign(S, DEFAULT_SETTINGS); saveSettings(); syncSettingsUI(); G.recalc(); toast('Configurações restauradas'); }); };
  $('#stLib', el).onclick = () => { if (S.source === 'sim') { Equip.lib = {}; Store.set('library', {}); Equip.observe(); toast('Biblioteca local limpa'); } else toast('No modo FS25 a biblioteca fica no PC (bridge/data/library.json)'); };
}
function renderAnn(el) {
  el.innerHTML = `<div class="card"><h3>Anúncios automáticos no rádio</h3>${fields(['pxSystem', 'pxVoice'])}<div class="note" style="margin:8px 0">Ative ou desative cada categoria e personalize a frase. Variáveis: {pct}, {equip}, {insumo}, {op}, {texto}.</div>
    ${Object.entries(ANNOUNCE).map(([k, a]) => { const c = annCfg(k); return `<div class="card" style="background:var(--k);margin-bottom:6px;padding:10px"><div class="trow" style="padding:0 0 6px"><b style="font-size:14px">${a.name}</b><label class="tg"><input type="checkbox" data-an="${k}" ${c.on ? 'checked' : ''}><span></span></label></div><input type="text" data-at="${k}" value="${esc(c.tpl)}"><div class="row" style="margin-top:6px"><button class="btn sm" data-ap="${k}">Ouvir</button><button class="btn sm" data-ar="${k}">Padrão</button></div></div>`; }).join('')}</div>`;
  bindSettings(el); const set = (k, v) => { S.announce = Object.assign({}, S.announce, { [k]: Object.assign(annCfg(k), v) }); saveSettings(); };
  $$('[data-an]', el).forEach(c => c.onchange = () => set(c.dataset.an, { on: c.checked })); $$('[data-at]', el).forEach(c => c.onchange = () => set(c.dataset.at, { tpl: c.value }));
  $$('[data-ap]', el).forEach(b => b.onclick = () => PX.speak(fillTpl(annCfg(b.dataset.ap).tpl, { pct: 10, equip: 'Plantadeira', insumo: 'sementes', op: 'Plantio', texto: 'Mensagem de exemplo.' })));
  $$('[data-ar]', el).forEach(b => b.onclick = () => { const k = b.dataset.ar; S.announce = Object.assign({}, S.announce); delete S.announce[k]; saveSettings(); renderAnn(el); });
}
function renderTrain(el) { el.innerHTML = `<div class="card"><h3>Modo treinamento</h3><p class="mut">O sistema guia, passo a passo, por uma operação completa. Cada passo conclui sozinho quando você o executa.</p><button class="btn w" id="trGo">Iniciar treinamento</button></div>`; $('#trGo', el).onclick = () => { Training.start(); go('maq', 'mine'); }; }
async function renderLog(el) {
  el.innerHTML = `<div class="cards c2"><div class="card"><h3>Comandos enviados ao jogo</h3>${Remote.recent.map(r => `<div class="kv"><span>${new Date(r.at).toLocaleTimeString('pt-BR')} · ${esc(r.label)}</span><span>${r.ok ? 'confirmado' : 'recusado: ' + esc(r.msg)}</span></div>`).join('') || '<div class="empty">Nenhum.</div>'}</div>
    <div class="card"><h3>Erros do app</h3>${Diag.errors.map(e => `<div class="kv"><span>${new Date(e.at).toLocaleTimeString('pt-BR')}</span><span>${esc(e.msg)}</span></div>`).join('') || '<div class="empty">Nenhum.</div>'}</div>
    <div class="card"><h3>Registro do serviço no PC</h3><div id="srvLog" class="empty">${S.source === 'bridge' ? 'Carregando…' : 'Disponível no modo FS25.'}</div></div></div>`;
  if (S.source === 'bridge') try { const j = await Link.api('/api/logs'); $('#srvLog', el).innerHTML = j.logs.slice(-40).reverse().map(l => `<div class="kv"><span>${l.t.slice(11, 19)} ${esc(l.level)}</span><span>${esc(l.msg)}</span></div>`).join(''); } catch (e) { $('#srvLog', el).textContent = e.message; }
}

/* ------------------------------- treinamento ------------------------------- */
const Training = {
  on: false, i: 0, t: 0,
  steps: [
    { txt: 'Abra Máquina › Minha máquina e confira o que foi reconhecido.', hint: 'Fabricante, modelo e implementos aparecem sozinhos.', done: () => UI.area === 'maq' },
    { txt: 'Ligue o implemento (botão Ligar no painel flutuante do GPS ou no Painel de comando).', hint: 'O estado só muda quando o jogo confirma.', done: () => T.impl.turnedOn || !Remote.has(T.impl, 'turnOn') },
    { txt: 'No GPS, alinhe a máquina e toque em “Ponto A”.', hint: 'No simulador use ◀ ▶ e ＋.', done: () => !!G.aPending || !!G.pattern },
    { txt: 'Avance pelo menos 15 m e toque em “Ponto B”.', hint: 'Isso cria todas as linhas paralelas.', done: () => !!G.pattern },
    { txt: 'Ative o piloto automático.', hint: 'Botão Piloto no painel flutuante.', done: () => G.pilot },
    { txt: 'Mantenha a precisão acima de 90% por alguns segundos.', hint: 'LEDs centrais acesos = linha perfeita.', done: () => G.pilot && G.precision > 90 && (Training.t += 0.2) > 4 },
    { txt: 'Acompanhe uma manobra de cabeceira completa.', hint: 'A sequência de automação roda sozinha.', done: () => G.passes.length > 0 && G.state === 'line' }
  ],
  start() { this.on = true; this.i = 0; this.t = 0; $('#trainBox').classList.remove('hidden'); Snd.ok(); this.render(); },
  stop(done) { this.on = false; $('#trainBox').classList.add('hidden'); if (done) { Store.set('trained', true); Alerts.push('info', 'Treinamento concluído!', 'trainDone'); } },
  render() { const s = this.steps[this.i]; $('#trStep').textContent = `Treinamento · ${this.i + 1}/${this.steps.length}`; $('#trText').textContent = s.txt; $('#trHint').textContent = s.hint; $('#trBar').innerHTML = this.steps.map((_, k) => `<i class="${k <= this.i ? 'on' : ''}"></i>`).join(''); },
  tick() { if (!this.on) return; if (this.steps[this.i].done()) { this.i++; this.t = 0; Snd.ok(); vibrate(40); if (this.i >= this.steps.length) return this.stop(true); this.render(); PX.speak(this.steps[this.i].txt); } }
};

/* ------------------------------- render geral ------------------------------- */
const RENDER = { maq: { mine: renderMine, console: renderConsole, twin: renderTwinSub }, ops: { service: el => { el.innerHTML = serviceHTML(); bindService(el); }, plan: renderPlan, auto: renderAuto, fields: renderFields, central: renderCentral, reports: renderReports, diag: renderDiag }, radio: { px: renderPX, ai: renderAI }, menu: { conn: renderConn, lib: renderLib, settings: renderSettings, ann: renderAnn, train: renderTrain, log: renderLog } };
function render() { if (UI.area === 'gps') { renderMcard(); return; } const el = $('#s-' + UI.area), f = RENDER[UI.area][UI.sub[UI.area]]; el.scrollTop = 0; f(el); updateLive(); }
function renderAll() { renderMcard(); if (UI.area !== 'gps' && !(UI.area === 'ops' && UI.sub.ops === 'plan')) { const el = $('#s-' + UI.area), st = el.scrollTop; if (document.activeElement && el.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; RENDER[UI.area][UI.sub[UI.area]](el); el.scrollTop = st; } }
function updateTop() {
  const p = $('#connPill'); let cls = '', txt;
  if (S.source === 'sim') { cls = 'ok'; txt = 'SIMULADOR'; } else if (T.live) { cls = 'ok'; txt = `FS25 · ${fmt(T.latency, 0)} ms`; } else { cls = 'bad'; txt = Link.connected ? 'SEM JOGO' : (Link.token ? 'RECONECTANDO' : 'NÃO PAREADO'); }
  p.className = 'pill ' + cls; p.querySelector('span').textContent = txt;
  $('#tbMachine').textContent = T.vehicle ? T.vehicle.name : '—'; $('#tbSub').textContent = T.vehicle ? `${T.impl.opName || ''} · ${T.fieldId}` : 'Máquina ativa';
  const n = Diag.run().filter(d => d.sev !== 'info').length, b = $('#bellCount'); b.textContent = n; b.classList.toggle('hidden', !n);
}

/* ------------------------------- inicialização e laço ------------------------------- */
function applyTheme() { const cab = (S.appTheme || 'cabine') !== 'mono'; document.body.classList.toggle('th-cab', cab); const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = cab ? '#367c2b' : '#090909'; applyInk(); }
function init() {
  applyTheme(); document.body.classList.toggle('night', S.night); buildNav(); initGPS();
  $('#bellBtn').onclick = () => go('ops', 'diag'); $('#trClose').onclick = () => Training.stop(false);
  Bus.on('equipment', () => { renderAll(); if (Twin.sel !== 'vehicle' && !findObj(Twin.sel)) Twin.sel = 'vehicle'; });
  Bus.on('library', () => renderAll()); Bus.on('central', () => { if (UI.area === 'ops' && UI.sub.ops === 'central') renderAll(); });
  Bus.on('needPair', () => { toast('Pareie este aparelho com o PIN do serviço no PC', 'warn', 6000); go('menu', 'conn'); });
  Bus.on('remote', updateCtls); Bus.on('conn', updateTop); Bus.on('auto', () => { if (UI.area === 'ops' && UI.sub.ops === 'auto' && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) renderAll(); });
  Bus.on('markers', () => { if (UI.area === 'ops' && UI.sub.ops === 'fields') renderAll(); });
  document.addEventListener('pointerdown', () => Snd.ensure(), { once: true });
  window.addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowUp') Sim.manualSpeed = clamp(Sim.manualSpeed + 1, 0, 30); if (e.key === 'ArrowDown') Sim.manualSpeed = clamp(Sim.manualSpeed - 1, 0, 30); if (e.key === 'ArrowLeft') Sim.steerInput = 1; if (e.key === 'ArrowRight') Sim.steerInput = -1; if (e.key === ' ') { e.preventDefault(); G.setPilot(!G.pilot); } });
  window.addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') Sim.steerInput = 0; });
  window.addEventListener('error', e => Diag.appError(e.error || e.message));
  Link.start();
  if (/^https?:$/.test(location.protocol) && !Store.get('srcChosen', false) && S.source !== 'bridge') fetch('/api/ping').then(r => r.json()).then(j => { if (j && j.app === 'onoobi-agro-gps') { S.source = 'bridge'; S.bridgeUrl = ''; saveSettings(); Link.start(); toast('Serviço do FS25 detectado neste endereço'); } }).catch(() => {});
  Assistant.say('Olá! Posso executar comandos (“levantar plantadeira”, “acender faróis traseiros”) e responder sobre a operação com os dados do jogo.');
  render(); updateTop(); requestAnimationFrame(loop);
}
let lastT = now(), slowT = 0, grainPrev = null;
function loop() {
  const t = now(), dt = Math.min(0.1, t - lastT); lastT = t;
  try {
    Link.tick(dt); G.update(dt); Auto.tick(dt);
    if (UI.area === 'gps') { if (UI.view3d) { const c = $('#v3dCanvas'), [W, H] = sizeCanvas(c); View3D.draw(c.getContext('2d'), W, H, dt); } else drawGPS(); }
    if (UI.area === 'maq' && UI.sub.maq === 'twin') { const c = $('#twinCanvas'); if (c) { const [W, H] = sizeCanvas(c); Twin.draw(c.getContext('2d'), W, H, dt); } }
    if (UI.area === 'ops') { if (UI.sub.ops === 'plan') drawPlan(); if (UI.sub.ops === 'central') drawFleet(); if (UI.sub.ops === 'reports') drawReplay(dt); }
    if (PX.tx || PX.rxNow) $$('#pxMeter i').forEach((x, i) => x.classList.toggle('on', i < 6 + Math.random() * 10));
    slowT += dt;
    if (slowT > 0.25) {
      slowT = 0; updateLive(); updateCtls(); if (UI.area === 'maq' && UI.sub.maq === 'console') updateConsole(); Training.tick(); if (UI.area === 'gps') updateGPS(); if (Math.random() < 0.2) updateTop();
      if (UI.area === 'ops' && UI.sub.ops === 'diag' && Math.random() < 0.25) renderAll();
      const eb = $('#effBox'); if (eb && eb.offsetParent) { const e = G.efficiencyNow(); eb.lastChild.textContent = e.score != null ? `${e.score}/100 · ${e.issues.join(', ') || 'ótima'}` : 'aguardando passada'; }
      // produtividade da colheita (medida pelo enchimento do graneleiro)
      const gf = [T.vehicle, ...T.impls].flatMap(o => (o || {}).fillUnits || []).find(f => f.cap > 0 && /WHEAT|BARLEY|CANOLA|MAIZE|SOY|OAT|SORGHUM|SUNFLOWER|RICE|GRAIN/.test(f.type));
      if (gf) { const st = Coverage.stats(); if (grainPrev) { const dl = gf.level - grainPrev.l, dh = st.coveredHa - grainPrev.h, dtt = t - grainPrev.t; if (dl > 0 && dtt > 0) UI.grainRate = lerp(UI.grainRate || 0, dl / dtt, 0.2); if (dl > 0 && dh > 0.0005) UI.yieldLha = lerp(UI.yieldLha || dl / dh, dl / dh, 0.2); } grainPrev = { l: gf.level, h: st.coveredHa, t }; }
    }
  } catch (e) { console.error(e); Diag.appError(e); }
  requestAnimationFrame(loop);
}
