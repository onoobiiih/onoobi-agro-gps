'use strict';
/* =====================================================================
   ONOOBI AGRO GPS PRO v2 — núcleo: utilidades, configurações, alertas, áudio
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const wrapPi = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const fmt = (v, d = 1) => (v == null || isNaN(v)) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const now = () => performance.now() / 1000;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const Store = {
  get(k, def) { try { const v = localStorage.getItem('anp2_' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem('anp2_' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};

/* Configurações persistentes: toda chave aqui muda comportamento real */
const DEFAULT_SETTINGS = {
  source: 'sim', bridgeUrl: '', telemetryHz: 10, operator: 'Operador 1',
  lookahead: 6, sensitivity: 1.0, turnStyle: 'bulb', turnRadius: 0,
  showOverlap: true, showGaps: true, mapUp: 'heading', night: false,
  sounds: true, alarms: true, vibration: true, pxSystem: true, pxVoice: true, radioFx: true, lang: 'pt', units: 'metric',
  overlapTol: 0.10, safety: 0.0, sectionControl: true, autoLift: true, autoSpeed: true, headlandAssist: true,
  headlandPasses: 1, headlandOrder: 'after', workSide: 1, firstPass: 'atual', pilotMode: 'auto', offset: 0.0, offsetStep: 0.02, effWidthPct: 100,
  workSpeed: 0, turnSpeed: 7, speedLimit: 0, opMode: 'auto',
  rates: {}, announce: {}, appTheme: 'cabine', consoleAccent: true, screenRole: 'auto', dispTheme: 'verde', cruisePresets: [6.4, 12, 25]
};
const S = Object.assign({}, DEFAULT_SETTINGS, Store.get('settings', {}));
const saveSettings = () => Store.set('settings', S);

const Bus = { h: {}, on(e, f) { (this.h[e] = this.h[e] || []).push(f); }, emit(e, d) { (this.h[e] || []).forEach(f => { try { f(d); } catch (err) { console.error(err); Diag.appError(err); } }); } };

/* ---------- áudio de interface ---------- */
const Snd = {
  ctx: null,
  ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; },
  tone(freq = 880, dur = 0.06, type = 'sine', vol = 0.07, when = 0) {
    if (!S.sounds) return; const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; o.connect(g); g.connect(c.destination);
    const t = c.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o.stop(t + dur + 0.02);
  },
  click() { this.tone(1500, 0.02, 'square', 0.02); },
  ok() { this.tone(880, 0.06); this.tone(1320, 0.08, 'sine', 0.06, 0.07); },
  warn() { if (S.alarms) { this.tone(660, 0.11, 'triangle', 0.09); this.tone(660, 0.11, 'triangle', 0.09, 0.17); } },
  crit() { if (S.alarms) for (let i = 0; i < 3; i++) this.tone(990, 0.09, 'sawtooth', 0.05, i * 0.15); },
  squelch(vol = 0.05, dur = 0.12) {
    if (!S.sounds || !S.radioFx) return; const c = this.ensure(); if (!c) return;
    const n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination); g.gain.value = vol; s.start();
  }
};
const vibrate = p => { if (S.vibration && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

/* ---------- alertas com categorias de anúncio no PX ---------- */
const ANNOUNCE = {
  cabeceira: { name: 'Cabeceira', tpl: 'Operador, cabeceira próxima.' },
  insumos: { name: 'Insumos e reservatórios', tpl: '{equip} com apenas {pct}% de {insumo}.' },
  transbordo: { name: 'Transbordo', tpl: 'Colheitadeira solicitando transbordo.' },
  interrupcao: { name: 'Operação interrompida', tpl: 'Operação interrompida. Verifique o implemento.' },
  conclusao: { name: 'Conclusão', tpl: 'Talhão concluído com sucesso.' },
  progresso: { name: 'Progresso', tpl: '{op} concluído em {pct}%.' },
  passada: { name: 'Passadas e linhas', tpl: '{texto}' },
  velocidade: { name: 'Velocidade', tpl: '{texto}' },
  qualidade: { name: 'Sobreposição, falhas e desvio', tpl: '{texto}' },
  conexao: { name: 'Conexão', tpl: '{texto}' },
  combustivel: { name: 'Combustível', tpl: 'Combustível em {pct}%.' },
  automacao: { name: 'Automação', tpl: '{texto}' },
  geral: { name: 'Geral', tpl: '{texto}' }
};
const annCfg = cat => Object.assign({ on: true, tpl: ANNOUNCE[cat] ? ANNOUNCE[cat].tpl : '{texto}' }, (S.announce || {})[cat] || {});
const fillTpl = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] != null ? vars[k] : '');

const Alerts = {
  list: [], last: {},
  /* level: info|warn|crit · cat: categoria de anúncio · vars: variáveis do modelo de frase */
  push(level, text, key, opts = {}) {
    const k = key || text, ts = now();
    if (this.last[k] && ts - this.last[k] < (opts.cooldown || 12)) return false; this.last[k] = ts;
    const cat = opts.cat || 'geral', cfg = annCfg(cat), spoken = fillTpl(cfg.tpl, Object.assign({ texto: text }, opts.vars || {})).trim() || text;
    const a = { level, text, cat, ts: Date.now() }; this.list.unshift(a); if (this.list.length > 80) this.list.pop();
    toast(text, level);
    if (level === 'crit') { Snd.crit(); vibrate([80, 60, 80]); } else if (level === 'warn') { Snd.warn(); vibrate(60); } else Snd.ok();
    if (S.pxSystem && opts.px !== false && cfg.on) PX.system(spoken, level, cat);
    Bus.emit('alert', a); return true;
  }
};
function toast(text, level = 'info', ms = 3600) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + level; el.innerHTML = '<i></i><span></span>'; el.querySelector('span').textContent = text;
  box.prepend(el); setTimeout(() => el.classList.add('out'), ms); setTimeout(() => el.remove(), ms + 450);
  while (box.children.length > 3) box.lastChild.remove();
}
