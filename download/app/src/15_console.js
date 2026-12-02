/* =====================================================================
   Painel de comando no estilo dos monitores de cabine (referência do
   usuário): barra de status, patinagem, trator visto de cima com pressão
   dos pneus, transmissão, pneus e navegação por ícones na base.
   Cada bloco só aparece se o veículo tiver a função; estados vêm do jogo.
   ===================================================================== */
const CP_TABS = [['geral', 'grid', 'Visão geral'], ['sinais', 'hand', 'Luzes e sinais'], ['conducao', 'wheel', 'Condução'], ['impl', 'plug', 'Implementos'], ['op', 'wheat', 'Operação'], ['diag', 'doc', 'Diagnóstico'], ['mais', 'menu', 'Mais']];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TIRE_MODES = [['road', 'Estrada'], ['field', 'Campo'], ['auto', 'Auto']];
UI.cpTab = 'geral';

function cpTiles(o, target, actions) {
  const defs = ctlDefs(o, target).filter(d => !actions || actions.includes(d.action)); if (!defs.length) return '';
  return `<div class="cp-tiles">${defs.map(d => `<button class="cp-tile" data-ctl="${target}|${d.action}|${d.param == null ? '' : d.param}" ${d.action === 'horn' ? 'data-hold="1"' : ''}>${svg(d.icon)}<span class="t"><small>${d.label}</small><b data-ctlst></b></span></button>`).join('')}</div>`;
}
function cpTractorSVG(v) {
  const combine = /harvester|combine/i.test(v.category || '');
  return `<svg viewBox="0 0 240 300" class="cp-trac" aria-label="Trator visto de cima">
    <rect x="96" y="30" width="48" height="16" rx="8" class="cp-pill" id="cpPill"/>
    <rect x="102" y="46" width="36" height="92" rx="10" class="cp-body"/>
    <rect x="40" y="${combine ? 92 : 96}" width="160" height="8" rx="4" class="cp-axle" id="cpAxF"/>
    <g id="cpWFL" transform="translate(48 98)"><rect x="-14" y="-28" width="28" height="56" rx="7" class="cp-wheel"/></g>
    <g id="cpWFR" transform="translate(192 98)"><rect x="-14" y="-28" width="28" height="56" rx="7" class="cp-wheel"/></g>
    <circle cx="120" cy="100" r="9" class="cp-lock" id="cpLkF"/>
    <rect x="80" y="132" width="80" height="78" rx="12" class="cp-cab"/>
    <circle cx="120" cy="160" r="15" class="cp-steer"/><circle cx="120" cy="160" r="5" class="cp-steer2"/>
    <rect x="30" y="226" width="180" height="10" rx="5" class="cp-axle on" id="cpAxR"/>
    <rect x="16" y="198" width="38" height="66" rx="9" class="cp-wheel"/><rect x="186" y="198" width="38" height="66" rx="9" class="cp-wheel"/>
    <circle cx="120" cy="231" r="9" class="cp-lock" id="cpLkR"/>
    <rect x="104" y="214" width="32" height="44" rx="6" class="cp-body"/>
  </svg>`;
}
function cpTire(pos, cls) { return `<div class="cp-tire ${cls}" id="cpT${pos}"><b>—</b><small>bar</small><em>—</em></div>`; }
function renderConsole(el) {
  const v = T.vehicle; if (!v) { el.innerHTML = '<div class="empty">Sem máquina conectada.</div>'; return; }
  const tab = UI.cpTab, hasTr = ['fourWD', 'diffFront', 'diffRear'].some(c => Remote.has(v, c)), hasTi = Remote.has(v, 'tirePressure');
  let body = '';
  if (tab === 'geral') {
    body = `<div class="cp-grid">
      <div class="cp-col cp-left"><div class="cp-card"><div class="cp-h">${svg('slip')}<span>Patinagem</span></div><div class="cp-big"><b id="cpSlip">—</b></div><div class="cp-bar"><i id="cpSlipBar"></i></div><small class="cp-mut" id="cpSlipTxt">calculada pelas rodas</small></div>
        <div class="cp-card"><div class="cp-h">${svg('cruise')}<span>Velocidade</span></div><div class="cp-big"><b data-live="spd"></b></div><small class="cp-mut">referência <span data-live="rec"></span></small></div></div>
      <div class="cp-col cp-center"><div class="cp-tracwrap">${cpTractorSVG(v)}${cpTire('FL', 'fl')}${cpTire('FR', 'fr')}${cpTire('RL', 'rl')}${cpTire('RR', 'rr')}</div>
        <div class="cp-motor"><div><small>Motor</small><b id="cpMotor">—</b></div><div class="cp-bar wide"><i id="cpLoad"></i></div><small class="cp-mut" id="cpLoadTxt"></small></div></div>
      <div class="cp-col cp-right">
        <div class="cp-sec"><div class="cp-h">${svg('wd')}<span>Transmissão</span></div>${hasTr ? cpTiles(v, 'vehicle', ['fourWD', 'diffFront', 'diffRear']) : `<div class="cp-note">O FS25 base não oferece 4x4 comutável nem bloqueios de diferencial. Com um mod de tração no veículo (ex.: VehicleControlAddon), os botões aparecem aqui.</div>`}</div>
        <div class="cp-sec"><div class="cp-h">${svg('tire')}<span>Pneus</span>${hasTi ? '<em class="cp-ok">disponível</em>' : ''}</div>${hasTi ? `<small class="cp-mut">Trator</small><div class="cp-seg" id="cpSeg">${TIRE_MODES.map(([k, l]) => `<button data-tire="${k}">${l}</button>`).join('')}</div><small class="cp-mut" id="cpTireTxt"></small>` : '<div class="cp-note">Pressão dos pneus requer um mod de pneus no veículo.</div>'}</div>
        <div class="cp-sec"><div class="cp-h">${svg('power')}<span>Rápido</span></div>${cpTiles(v, 'vehicle', ['engine', 'cruise'])}</div>
      </div></div>`;
  } else if (tab === 'sinais') body = `<div class="cp-sec"><div class="cp-h">${svg('light')}<span>Faróis</span></div>${cpTiles(v, 'vehicle', ['lights']) || '<div class="cp-note">Sem faróis controláveis.</div>'}</div><div class="cp-sec"><div class="cp-h">${svg('hazard')}<span>Sinalização</span></div>${cpTiles(v, 'vehicle', ['beacon', 'turn', 'horn']) || '<div class="cp-note">Sem sinalização controlável.</div>'}</div>`;
  else if (tab === 'conducao') body = `<div class="cp-sec"><div class="cp-h">${svg('power')}<span>Motor e velocidade</span></div>${cpTiles(v, 'vehicle', ['engine', 'cruise'])}
      ${Remote.has(v, 'cruise') ? `<div class="cp-row"><span>Velocidade do controle</span><div class="stepper"><button id="crM">−</button><b class="num" id="crV">${fmt(v.cruise.speed || 10, 0)}</b><button id="crP">+</button></div></div>` : ''}</div>
    <div class="cp-sec"><div class="cp-h">${svg('pilot')}<span>Piloto automático</span></div><div class="cp-tiles"><button class="cp-tile ${G.pilot ? 'on' : ''}" id="cpPilot">${svg('pilot')}<span class="t"><small>Piloto do app</small><b>${G.pilot ? 'Ligado' : 'Desligado'}</b></span></button><button class="cp-tile" id="cpStop">${svg('stop')}<span class="t"><small>Parar automação</small><b>Parar</b></span></button><button class="cp-tile ${T.emergency ? 'on' : ''}" id="cpEm">${svg('hazard')}<span class="t"><small>Emergência</small><b>${T.emergency ? 'Liberar' : 'Acionar'}</b></span></button></div>
      ${fields(['workSpeed', 'turnSpeed', 'speedLimit'])}</div>`;
  else if (tab === 'impl') body = T.impls.map(i => `<div class="cp-sec"><div class="cp-h">${svg('plug')}<span>${esc(POS_NAMES[i.position] || '')} · ${esc(i.name)}</span><button class="cp-link" data-equip="${i.id}">detalhes</button></div>${cpTiles(i, i.id) || '<div class="cp-note">Sem comandos remotos neste equipamento.</div>'}${i.sections && Remote.has(i, 'sections') ? `<div class="cp-seg">${i.sections.map((x, k) => `<button class="${x ? 'on' : ''}" data-sec="${i.id}|${k}">S${k + 1}</button>`).join('')}</div>` : ''}</div>`).join('') || '<div class="cp-note">Nenhum implemento acoplado.</div>';
  else if (tab === 'op') body = `<div class="cp-sec">${serviceHTML(true)}</div>`;
  else if (tab === 'diag') { const d = Diag.run(); body = `<div class="cp-sec">${d.map(x => `<div class="cp-diag ${x.sev}"><b>${esc(x.title)}</b><small>${x.source === 'telemetria' ? 'confirmado pela telemetria' : 'estimativa'} · ${esc(x.fix)}</small></div>`).join('') || '<div class="cp-note">Nenhum problema detectado.</div>'}</div>`; }
  else body = `<div class="cp-sec"><div class="cp-tiles"><button class="cp-tile" data-go="maq/mine">${svg('maq')}<span class="t"><small>Máquina</small><b>Minha máquina</b></span></button><button class="cp-tile" data-go="maq/twin">${svg('cam')}<span class="t"><small>3D</small><b>Gêmeo digital</b></span></button><button class="cp-tile" data-equip="vehicle">${svg('doc')}<span class="t"><small>Ficha</small><b>Especificações</b></span></button></div></div>${unsupportedHTML(v, 'vehicle')}`;
  el.innerHTML = `<div class="cp ${S.consoleAccent ? '' : 'mono'}">
    <div class="cp-top"><button class="cp-ico" data-go="maq/mine" aria-label="Minha máquina">${svg('menu')}</button><span class="cp-name">${esc(v.brand ? v.brand + ' ' : '')}${esc(v.model || v.name)}</span>
      <span class="cp-stat" id="cpDate">—</span><span class="cp-stat">${svg('sun')}<span id="cpTemp">—</span></span><span class="cp-stat num" id="cpTime">—</span><span class="cp-stat num" id="cpMoney">—</span><button class="cp-acc" id="cpAcc" aria-label="Estado do motor"></button></div>
    <div class="cp-main">${body}</div>
    <nav class="cp-nav">${CP_TABS.map(([k, ic, l]) => `<button data-cp="${k}" class="${k === tab ? 'on' : ''}" aria-label="${l}">${svg(ic)}${k === 'mais' ? '<span>Mais</span>' : ''}</button>`).join('')}</nav></div>`;
  holdBind(el); bindSettings(el); if (tab === 'op') bindService(el);
  $$('[data-cp]', el).forEach(b => b.onclick = () => { UI.cpTab = b.dataset.cp; Snd.click(); renderConsole(el); });
  $$('[data-tire]', el).forEach(b => b.onclick = () => { Snd.click(); Remote.send('vehicle', 'tireMode', b.dataset.tire, 'Pneus: ' + b.textContent); });
  $$('[data-sec]', el).forEach(b => b.onclick = () => { const [id, k] = b.dataset.sec.split('|'), im = findObj(id), arr = im.sections.slice(); arr[+k] = !arr[+k]; Remote.send(im.id, 'sections', arr, `Seção ${+k + 1}`); });
  const cr = d => { const s2 = clamp((v.cruise.speed || 10) + d, 1, v.maxSpeed || 50); $('#crV').textContent = fmt(s2, 0); Remote.send('vehicle', 'cruise', { speed: s2 }, 'Velocidade do controle'); };
  if ($('#crM', el)) { $('#crM', el).onclick = () => cr(-1); $('#crP', el).onclick = () => cr(1); }
  if ($('#cpPilot', el)) { $('#cpPilot', el).onclick = () => { G.setPilot(!G.pilot); renderConsole(el); }; $('#cpStop', el).onclick = () => Auto.stopAll(); $('#cpEm', el).onclick = () => T.emergency ? Auto.release() : confirmUI('Acionar parada de emergência?', () => Auto.emergency()); }
  $('#cpAcc', el).onclick = () => openEquip('vehicle');
  updateCtls(); updateConsole();
}
function updateConsole() {
  const v = T.vehicle; if (!v || !$('.cp') || !$('.cp').offsetParent) return;
  const e = T.env, mn = Math.floor(e.minutes || 0);
  $('#cpDate').textContent = e.day ? `Dia ${e.day} · ${MONTHS[(e.month || 1) - 1] || ''}` : '—';
  $('#cpTemp').textContent = e.temp != null ? fmt(e.temp, 0) + '°C' : '—';
  $('#cpTime').textContent = `${String(Math.floor(mn / 60)).padStart(2, '0')}:${String(mn % 60).padStart(2, '0')}`;
  $('#cpMoney').textContent = e.moneyText || (e.money != null ? fmt(e.money, 0) : '—');
  $('#cpAcc').classList.toggle('off', !v.engineOn);
  if (!$('#cpSlip')) return;
  const slip = v.slip; $('#cpSlip').innerHTML = slip != null ? `${fmt(slip * 100, 0)}<small>%</small>` : '—';
  $('#cpSlipBar').style.width = slip != null ? Math.min(100, slip * 400) + '%' : '0'; $('#cpSlipBar').classList.toggle('hi', slip > 0.15);
  $('#cpSlipTxt').textContent = slip == null ? 'não informada pelo jogo' : slip > 0.15 ? 'alta: ligue o 4x4 ou baixe a pressão' : 'calculada pelas rodas';
  $('#cpMotor').textContent = v.engineOn ? 'Ligado' : (v.starting ? 'Partida…' : 'Desligado');
  const load = v.engineLoad != null ? v.engineLoad : null; $('#cpLoad').style.width = load != null ? load * 100 + '%' : (v.rpm ? Math.min(100, v.rpm / 23) + '%' : '0');
  $('#cpLoadTxt').textContent = load != null ? `carga ${fmt(load * 100, 0)}% · ${fmt(v.rpm, 0)} rpm` : `${fmt(v.rpm, 0)} rpm`;
  $('#cpAxF').classList.toggle('on', !!v.fourWD || !Remote.has(v, 'fourWD') && /harvester|combine/i.test(v.category || ''));
  $('#cpLkF').classList.toggle('on', !!v.diffFront); $('#cpLkR').classList.toggle('on', !!v.diffRear); $('#cpPill').classList.toggle('on', !!v.fourWD);
  const st = clamp(v.steer || 0, -1, 1) * -28; $('#cpWFL').setAttribute('transform', `translate(48 98) rotate(${st})`); $('#cpWFR').setAttribute('transform', `translate(192 98) rotate(${st})`);
  const tires = v.tires, mode = tires && tires.mode, names = { road: 'Estrada', field: 'Campo', auto: 'Auto' };
  ['FL', 'FR', 'RL', 'RR'].forEach(p => { const box = $('#cpT' + p); if (!box) return; const w = tires && tires.wheels.find(x => x.pos === p); box.querySelector('b').textContent = w && w.bar != null ? fmt(w.bar, 1) : '—'; box.querySelector('em').textContent = tires ? names[mode] || '—' : 'sem dado'; box.classList.toggle('na', !tires); });
  const pend = Remote.isPending('vehicle', 'tireMode');
  $$('#cpSeg [data-tire]').forEach(b => { b.classList.toggle('on', b.dataset.tire === mode && !pend); b.classList.toggle('pend', pend); });
  const tt = $('#cpTireTxt'); if (tt && tires) tt.textContent = pend ? 'aguardando o jogo…' : `${fmt(tires.wheels[0].bar, 2)} bar${mode === 'auto' ? ' · campo no talhão, estrada fora' : ''}`;
}
RENDER.maq.console = renderConsole;
