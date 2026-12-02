#!/usr/bin/env node
/* =====================================================================
   ONOOBI AGRO GPS PRO — serviço de comunicação v2 (Node.js, sem dependências)
   - Mod ⇄ ponte: telemetry.xml / commands.xml (o Lua do FS25 não tem rede)
   - Ponte ⇄ app: HTTP + SSE na rede local, com pareamento por PIN e tokens
   - Fila de comandos com id e confirmação (ack) vinda do jogo
   - Estado seguro: sem app conectado ou sem comando de piloto → piloto desligado
   - Biblioteca de equipamentos (reconhecimento salvo, fotos, busca na internet)
   - Central de operações (frota, ordens de serviço, transbordo, PX entre fazendas)
   Uso: node server.js [--port 8770] [--dir ...] [--fake] [--central] [--config config.json]
   ===================================================================== */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const CFG_FILE = path.resolve(arg('--config', path.join(__dirname, 'config.json')));
const cfg = Object.assign({ port: 8770, hz: 10, pin: null, managerPin: null, central: false, upstream: null, upstreamToken: null, centralToken: null,
  modsDir: null, gameDir: null, anthropicKey: null, braveKey: null, anthropicModel: 'claude-sonnet-5-5' }, fs.existsSync(CFG_FILE) ? JSON.parse(fs.readFileSync(CFG_FILE, 'utf8')) : {});
const PORT = +arg('--port', process.env.ANP_PORT || cfg.port), FAKE = args.includes('--fake'), CENTRAL = args.includes('--central') || cfg.central;
const DATA = path.join(__dirname, 'data'); fs.mkdirSync(path.join(DATA, 'images'), { recursive: true }); fs.mkdirSync(path.join(__dirname, 'logs'), { recursive: true });

function defaultDir() {
  const home = os.homedir(), c = ['Documents', 'OneDrive/Documents', 'OneDrive/Documentos', 'Documentos'].map(d => path.join(home, d, 'My Games', 'FarmingSimulator2025', 'modSettings', 'FS25_AgroNavPro'));
  c.push(path.join(home, 'Library', 'Application Support', 'FarmingSimulator2025', 'modSettings', 'FS25_AgroNavPro'));
  for (const x of c) if (fs.existsSync(path.dirname(x))) return x;
  return FAKE ? path.join(DATA, 'fake_modSettings') : c[0];
}
const DIR = arg('--dir', process.env.ANP_DIR || cfg.dir || defaultDir());
if (!cfg.modsDir) cfg.modsDir = path.join(path.dirname(path.dirname(DIR)), 'mods');
const TELEMETRY = path.join(DIR, 'telemetry.xml'), COMMANDS = path.join(DIR, 'commands.xml');
const APP = [path.join(__dirname, 'app', 'index.html'), path.join(__dirname, '..', 'app', 'dist', 'index.html')].find(f => fs.existsSync(f));
fs.mkdirSync(DIR, { recursive: true });

/* ---------------- registro de erros ---------------- */
const LOGF = path.join(__dirname, 'logs', 'bridge.log'), logBuf = [];
function log(level, msg, extra) {
  const line = { t: new Date().toISOString(), level, msg: String(msg), extra };
  logBuf.push(line); if (logBuf.length > 500) logBuf.shift();
  try { fs.appendFileSync(LOGF, JSON.stringify(line) + '\n'); } catch (e) {}
  if (level !== 'debug') console.log(`[${level}] ${msg}`);
}

/* ---------------- persistência simples ---------------- */
const jload = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const jsave = (f, v) => { const p = path.join(DATA, f); fs.writeFileSync(p + '.tmp', JSON.stringify(v, null, 1)); fs.renameSync(p + '.tmp', p); };

/* ---------------- autenticação (PIN → token) ---------------- */
const PIN = String(cfg.pin || (100000 + crypto.randomInt(900000)));
const MANAGER_PIN = String(cfg.managerPin || (100000 + crypto.randomInt(900000)));
const tokens = jload('tokens.json', {}); // token → {name, operator, role, created}
const pairTries = new Map();
function auth(req) {
  const h = req.headers.authorization || '', q = new URL(req.url, 'http://x').searchParams.get('token');
  const t = h.startsWith('Bearer ') ? h.slice(7) : q; return t && tokens[t] ? Object.assign({ token: t }, tokens[t]) : null;
}

/* ---------------- SSE ---------------- */
const clients = new Map(); // res → {session, operator, role}
let principal = null; // sessão da tela principal (a única que pilota)
const sessOf = req => String(req.headers['x-session'] || '');
function setPrincipal(s) { principal = s; broadcast('role', { principal }); log('info', 'Tela principal: ' + (s || 'nenhuma')); }
function send(res, event, data) { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function broadcast(event, data, filter) { for (const [res, c] of clients) if (!filter || filter(c)) send(res, event, data); }
setInterval(() => { for (const res of clients.keys()) res.write(': ping\n\n'); }, 15000);

/* ---------------- estado do mod ---------------- */
let last = null, lastMtime = 0, lastSeq = -1, lastSession = null; const stats = { frames: 0, errors: 0, lastFrameAt: 0 };
const unescapeXml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&');
function onTelemetry(data, mtime) {
  if (data.seq === lastSeq && data.session === lastSession) return; lastSeq = data.seq;
  if (data.session !== lastSession) { if (lastSession) log('info', 'Nova sessão do jogo: ' + data.session); lastSession = data.session; }
  data.sentAt = Date.now(); data.fileAgeMs = mtime ? Math.max(0, Date.now() - mtime) : 0;
  last = data; stats.frames++; stats.lastFrameAt = Date.now();
  for (const a of data.acks || []) resolveAck(a);
  Library.observe(data);
  broadcast('telemetry', data);
}
function pollTelemetry() {
  fs.stat(TELEMETRY, (err, st) => {
    if (err || st.mtimeMs === lastMtime) return; lastMtime = st.mtimeMs;
    fs.readFile(TELEMETRY, 'utf8', (e, txt) => {
      if (e) return; const m = txt.match(/<json>([\s\S]*?)<\/json>/); if (!m) return;
      try { onTelemetry(JSON.parse(unescapeXml(m[1])), st.mtimeMs); } catch (ex) { stats.errors++; }
    });
  });
}
setInterval(pollTelemetry, Math.max(20, 1000 / cfg.hz / 2));

/* ---------------- piloto + fila de comandos → commands.xml ---------------- */
const drive = { pilot: 0, tx: 0, tz: 0, speed: -1, engage: 0, xte: 0, line: 0, head: -1, rec: 0, prec: 0, pct: 0, state: 'idle', alert: '' };
let driveAt = 0, fileSeq = 0, lastId = 0; const queue = []; // {id, target, action, value, at, by}
const EPOCH = Date.UTC(2026, 0, 1);
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
let writing = false, dirty = false;
function writeCommands() {
  if (writing) { dirty = true; return; } writing = true; fileSeq++;
  const now = Date.now(); while (queue.length && now - queue[0].at > 6000) queue.shift();
  const cmdXml = queue.map(c => {
    const v = c.value; let extra = '';
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (v.speed != null) extra += ` speed="${+v.speed}"`; if (v.state != null) extra += ` state="${v.state ? 1 : 0}"`; }
    const val = Array.isArray(v) ? '' : (typeof v === 'object' && v ? '' : esc(v === true ? 'true' : v === false ? 'false' : v));
    return `  <cmd id="${c.id}" target="${esc(c.target)}" action="${esc(c.action)}" value="${val}"${extra}${Array.isArray(v) ? ` list="${v.map(x => x ? 1 : 0).join(',')}"` : ''}/>`;
  }).join('\n');
  const xml = `<?xml version="1.0" encoding="utf-8" standalone="no" ?>\n<commands seq="${fileSeq}">\n  <drive ${Object.entries(drive).map(([k, v]) => `${k}="${esc(k === 'pilot' ? (v ? 'true' : 'false') : v)}"`).join(' ')}/>\n${cmdXml}\n</commands>\n`;
  const tmp = COMMANDS + '.tmp';
  fs.writeFile(tmp, xml, e => { if (e) { writing = false; return log('error', 'Gravando comandos: ' + e.message); } fs.rename(tmp, COMMANDS, () => { writing = false; if (dirty) { dirty = false; writeCommands(); } }); });
}
function enqueue(c, by) {
  const id = Math.max(lastId + 1, Math.floor((Date.now() - EPOCH) / 100)); lastId = id;
  const item = { id, target: c.target == null ? 'vehicle' : c.target, action: String(c.action || ''), value: c.value, at: Date.now(), by: by.session };
  queue.push(item); pending.set(id, item); writeCommands();
  log('debug', `cmd ${id} ${item.action} → ${item.target}`, { value: c.value, by: by.operator });
  return id;
}
const pending = new Map();
function resolveAck(a) {
  const p = pending.get(a.id); if (!p) return; pending.delete(a.id);
  const i = queue.findIndex(q => q.id === a.id); if (i >= 0) queue.splice(i, 1);
  if (!a.ok) log('warn', `Comando ${p.action} recusado pelo jogo: ${a.msg}`);
  broadcast('ack', a);
}
setInterval(() => { // sem confirmação → avisa o app
  const now = Date.now();
  for (const [id, p] of pending) if (now - p.at > 4500) { pending.delete(id); broadcast('ack', { id, ok: false, msg: 'Sem confirmação do jogo (mod ativo? jogo pausado?)' }); log('warn', 'Comando sem confirmação: ' + p.action); }
  // estado seguro: piloto sem atualização do app
  if (drive.pilot && now - driveAt > 1500) { drive.pilot = 0; drive.speed = -1; writeCommands(); log('warn', 'App parou de enviar o piloto: piloto desligado (estado seguro)'); broadcast('safe', { reason: 'app' }); }
}, 300);

/* ---------------- biblioteca de equipamentos ---------------- */
const lookup = require('./lib/lookup'), gameimage = require('./lib/gameimage');
const Library = {
  db: jload('library.json', {}),
  key(o) { return (o.configFile || o.name || 'desconhecido').replace(/\\/g, '/'); },
  observe(d) {
    const items = []; if (d.vehicle) items.push(Object.assign({ kind: 'vehicle' }, d.vehicle)); (d.implements || []).forEach(i => items.push(Object.assign({ kind: 'implement' }, i)));
    let changed = false;
    for (const o of items) {
      const k = this.key(o); const e = this.db[k] || (this.db[k] = { key: k, firstSeen: Date.now(), lookups: {}, photos: [] });
      const game = { name: o.name, brand: o.brand, model: o.model, category: o.category, mod: o.mod, dlc: o.dlc, power: o.power, maxSpeed: o.maxSpeed, width: o.workWidth || o.width,
        configs: o.configs, specs: o.specs, caps: o.caps, fill: (o.fillUnits || []).map(f => ({ type: f.type, title: f.title, cap: f.cap })), image: o.image, sim: !!o.sim, kind: o.kind, position: o.position };
      const sig = JSON.stringify(game); if (sig !== e.sig) { e.game = game; e.sig = sig; changed = true; }
      if (Date.now() - (e.lastSeen || 0) > 60000) { e.lastSeen = Date.now(); changed = true; }
    }
    if (changed) { jsave('library.json', this.db); broadcast('library', { keys: Object.keys(this.db).length }); }
  },
  pub(e) { const { sig, ...r } = e; return r; }
};

/* ---------------- central de operações ---------------- */
const Central = {
  st: jload('central.json', { orders: [], transfers: [] }), fleet: new Map(), px: [],
  save() { jsave('central.json', this.st); },
  push(p) { this.fleet.set(p.operator + '@' + p.bridge, Object.assign(p, { at: Date.now() })); },
  snapshot(op) {
    const fleet = [...this.fleet.values()].filter(f => Date.now() - f.at < 15000);
    return { fleet, orders: this.st.orders.filter(o => !op || o.operator === op || o.operator === '*'), transfers: this.st.transfers.filter(t => Date.now() - t.at < 3600e3) };
  },
  order(o, by) { const n = Object.assign({ id: 'OS-' + Date.now().toString(36).toUpperCase(), status: 'enviada', at: Date.now(), by: by.operator }, o); this.st.orders.unshift(n); this.st.orders = this.st.orders.slice(0, 200); this.save(); return n; },
  updOrder(id, status, by) { const o = this.st.orders.find(x => x.id === id); if (!o) return null; o.status = status; o.updatedBy = by.operator; o.updatedAt = Date.now(); this.save(); return o; },
  transfer(t, by) { const n = Object.assign({ id: 'TB-' + Date.now().toString(36).toUpperCase(), status: 'aberta', at: Date.now(), from: by.operator }, t); this.st.transfers.unshift(n); this.st.transfers = this.st.transfers.slice(0, 100); this.save(); return n; },
  updTransfer(id, status, by) { const t = this.st.transfers.find(x => x.id === id); if (!t) return null; t.status = status; t.by = by.operator; t.updatedAt = Date.now(); this.save(); return t; }
};
const BRIDGE_ID = crypto.createHash('md5').update(os.hostname() + PORT).digest('hex').slice(0, 6);
function mySummary(operator) {
  if (!last || !last.vehicle) return null; const v = last.vehicle, imp = (last.implements || []).find(i => i.width > 0) || (last.implements || [])[0];
  const fill = imp && (imp.fillUnits || []).find(f => f.cap > 0) || (v.fillUnits || []).find(f => f.cap > 0);
  return { operator, bridge: BRIDGE_ID, machine: v.name, brand: v.brand, implement: imp && imp.name, x: v.x, z: v.z, h: v.heading, speed: v.speed, fieldId: last.field && last.field.id,
    fuel: v.fuel, fill: fill ? fill.level / fill.cap : null, fillType: fill && fill.title, status: appState.status || (v.speed > 1 ? 'Em movimento' : 'Parado'), op: appState.op, area: appState.area, progress: appState.progress, photoKey: Library.key(v) };
}
const appState = {};
async function upstream(pathname, body) { // ponte local → central remota
  if (!cfg.upstream) throw new Error('Central não configurada (upstream)');
  const u = new URL(pathname, cfg.upstream);
  return new Promise((res, rej) => {
    const r = (u.protocol === 'https:' ? require('https') : http).request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (cfg.upstreamToken || '') } }, rs => { const ch = []; rs.on('data', d => ch.push(d)); rs.on('end', () => { try { const j = JSON.parse(Buffer.concat(ch).toString()); rs.statusCode < 400 ? res(j) : rej(new Error(j.error || rs.statusCode)); } catch (e) { rej(e); } }); });
    r.on('error', rej); r.setTimeout(5000, () => r.destroy(new Error('timeout'))); r.end(JSON.stringify(body || {}));
  });
}
let centralSnap = { fleet: [], orders: [], transfers: [] }, pxSince = Date.now();
setInterval(async () => {
  const ops = [...new Set([...clients.values()].map(c => c.operator))];
  if (CENTRAL) { ops.forEach(op => { const s = mySummary(op); if (s) Central.push(s); }); centralSnap = Central.snapshot(); broadcast('central', centralSnap); return; }
  if (!cfg.upstream) return;
  try {
    const r = await upstream('/central/sync', { summaries: ops.map(mySummary).filter(Boolean), since: pxSince });
    centralSnap = r; broadcast('central', r);
    (r.px || []).forEach(m => { pxSince = Math.max(pxSince, m.ts); if (m.bridge !== BRIDGE_ID) relayPX(m, false); });
  } catch (e) { if (!upstream.warned) { upstream.warned = true; log('warn', 'Central indisponível: ' + e.message); } }
}, 2000);

/* ---------------- rádio PX ---------------- */
function relayPX(m, forward) {
  broadcast('px', m, c => !m.to || m.to === c.operator || m.from === c.operator);
  if (CENTRAL) { Central.px.push(m); if (Central.px.length > 300) Central.px.shift(); }
  else if (forward && cfg.upstream && !m.chunk) upstream('/central/px', m).catch(() => {});
}

/* ---------------- HTTP ---------------- */
function body(req, limit) {
  return new Promise((res, rej) => { let n = 0; const ch = []; req.on('data', d => { n += d.length; if (n > limit) { rej(new Error('Corpo muito grande')); req.destroy(); } else ch.push(d); }); req.on('end', () => { try { res(ch.length ? JSON.parse(Buffer.concat(ch).toString('utf8')) : {}); } catch (e) { rej(new Error('JSON inválido')); } }); });
}
const J = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

const routes = {
  'POST /api/pair': async (req, res) => {
    const ip = req.socket.remoteAddress, t = pairTries.get(ip) || []; const recent = t.filter(x => Date.now() - x < 60000);
    if (recent.length >= 6) return J(res, 429, { error: 'Muitas tentativas. Aguarde 1 minuto.' });
    recent.push(Date.now()); pairTries.set(ip, recent);
    const b = await body(req, 4096); const pin = String(b.pin || '');
    const role = pin === PIN ? 'operator' : (CENTRAL && pin === MANAGER_PIN ? 'manager' : null);
    if (!role) { log('warn', 'PIN incorreto de ' + ip); return J(res, 403, { error: 'PIN incorreto' }); }
    const token = crypto.randomBytes(24).toString('hex');
    tokens[token] = { name: String(b.device || 'Aparelho').slice(0, 40), operator: String(b.operator || 'Operador').slice(0, 40), role, created: Date.now() }; jsave('tokens.json', tokens);
    log('info', `Aparelho pareado: ${tokens[token].name} (${tokens[token].operator}, ${role})`);
    J(res, 200, { token, role, bridge: BRIDGE_ID, central: CENTRAL });
  },
  'GET /api/stream': (req, res, who) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const session = crypto.randomBytes(6).toString('hex');
    clients.set(res, { session, operator: who.operator, role: who.role, token: who.token });
    send(res, 'hello', { version: '2.0.0', session, operator: who.operator, role: who.role, bridge: BRIDGE_ID, central: CENTRAL, upstream: !!cfg.upstream,
      lookup: { anthropic: !!(cfg.anthropicKey || process.env.ANTHROPIC_API_KEY), brave: !!(cfg.braveKey || process.env.BRAVE_API_KEY) }, gameImages: !!cfg.modsDir });
    if (last) send(res, 'telemetry', last); send(res, 'central', centralSnap); send(res, 'role', { principal });
    req.on('close', () => {
      clients.delete(res);
      if (principal === session) setPrincipal(null);
      const stillMine = [...clients.values()].some(c => c.token === who.token);
      if (!stillMine && drive.pilot) { drive.pilot = 0; writeCommands(); log('warn', 'App desconectado: piloto desligado (estado seguro)'); }
    });
  },
  'POST /api/drive': async (req, res, who) => {
    const b = await body(req, 16384);
    if (principal && sessOf(req) && sessOf(req) !== principal) return J(res, 409, { error: 'Somente a tela principal pilota' });
    driveAt = Date.now();
    for (const k of Object.keys(drive)) if (b[k] !== undefined) drive[k] = typeof drive[k] === 'number' ? (Number(b[k]) || 0) : String(b[k]).slice(0, 140);
    drive.pilot = b.pilot ? 1 : 0; Object.assign(appState, { status: b.status, op: b.op, area: b.area, progress: b.pct });
    writeCommands(); J(res, 200, { ok: true });
  },
  'POST /api/cmd': async (req, res, who) => {
    const b = await body(req, 16384); if (!b.action) return J(res, 400, { error: 'action obrigatória' });
    if (b.type === 'sim') { if (!FAKE) return J(res, 400, { error: 'Somente no modo --fake' }); return J(res, 200, { id: fakeSimCmd(b) }); }
    J(res, 200, { id: enqueue(b, who) });
  },
  'POST /api/px': async (req, res, who) => {
    const b = await body(req, 6 * 1024 * 1024);
    if (!b.text && !b.audio && !b.chunk) return J(res, 400, { error: 'vazio' });
    const m = { id: b.id || crypto.randomBytes(5).toString('hex'), from: who.operator, machine: last && last.vehicle ? last.vehicle.name : null, ch: b.ch | 0, to: b.to || null, kind: b.kind || null,
      text: b.text ? String(b.text).slice(0, 400) : undefined, audio: typeof b.audio === 'string' && b.audio.startsWith('data:audio/') ? b.audio : undefined,
      chunk: b.chunk || undefined, ts: Date.now(), bridge: BRIDGE_ID };
    relayPX(m, true); J(res, 200, { ok: true, id: m.id });
  },
  /* licença Plus compartilhada entre as telas pareadas (o app confere a assinatura) */
  'GET /api/plus': async (req, res) => J(res, 200, { token: jload('plus.json', {}).token || null }),
  'POST /api/plus': async (req, res) => { const b = await body(req, 4096); if (typeof b.token !== 'string' || b.token.length > 2000 || !/^[\w-]+\.[\w-]+$/.test(b.token)) return J(res, 400, { error: 'licença inválida' }); jsave('plus.json', { token: b.token, at: Date.now() }); log('info', 'Licença Plus registrada para as telas desta ponte'); J(res, 200, { ok: true }); },
  'POST /api/role': async (req, res, who) => { const b = await body(req, 1024), me = sessOf(req); if (!me) return J(res, 400, { error: 'sessão' }); if (b.claim && (!principal || b.force)) setPrincipal(me); if (b.release && principal === me) setPrincipal(null); J(res, 200, { principal }); },
  'POST /api/sync': async (req, res, who) => { const b = await body(req, 2 * 1024 * 1024); broadcast('sync', { from: sessOf(req), kind: String(b.kind || ''), data: b.data }); J(res, 200, { ok: true }); },
  'POST /api/log': async (req, res, who) => { const b = await body(req, 16384); log(b.level === 'error' ? 'error' : 'warn', `[app ${who.operator}] ${String(b.msg).slice(0, 500)}`); J(res, 200, { ok: true }); },
  'GET /api/logs': (req, res) => J(res, 200, { logs: logBuf.slice(-200) }),
  'GET /api/status': (req, res) => J(res, 200, { dir: DIR, bridge: BRIDGE_ID, clients: clients.size, ...stats, telemetryAgeMs: stats.lastFrameAt ? Date.now() - stats.lastFrameAt : null, queue: queue.length, pending: pending.size, central: CENTRAL, upstream: cfg.upstream || null }),
  'GET /api/library': (req, res) => J(res, 200, { items: Object.values(Library.db).map(e => Library.pub(e)) }),
  'POST /api/library/photo': async (req, res) => { // envio de foto personalizada
    const b = await body(req, 8 * 1024 * 1024), e = Library.db[b.key]; if (!e) return J(res, 404, { error: 'Equipamento não está na biblioteca' });
    const m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(b.data || ''); if (!m) return J(res, 400, { error: 'Envie PNG, JPEG ou WEBP' });
    const f = crypto.createHash('md5').update(m[3]).digest('hex').slice(0, 16) + '.' + (m[2] === 'jpeg' ? 'jpg' : m[2]);
    fs.writeFileSync(path.join(DATA, 'images', f), Buffer.from(m[3], 'base64'));
    e.photos.unshift({ file: f, source: 'Foto enviada pelo usuário', kind: 'user', at: Date.now() }); jsave('library.json', Library.db); J(res, 200, { ok: true, file: f });
  },
  'POST /api/library/gameimage': async (req, res) => {
    const b = await body(req, 4096), e = Library.db[b.key]; if (!e || !e.game) return J(res, 404, { error: 'Equipamento não está na biblioteca' });
    try {
      const png = gameimage.loadStoreImage(e.game.image, e.game.mod, cfg), f = 'game_' + crypto.createHash('md5').update(e.key).digest('hex').slice(0, 12) + '.png';
      fs.writeFileSync(path.join(DATA, 'images', f), png);
      e.photos = e.photos.filter(p => p.kind !== 'game'); e.photos.push({ file: f, source: 'Imagem de catálogo do FS25' + (e.game.mod ? ` (mod ${e.game.mod})` : ''), kind: 'game', at: Date.now() });
      jsave('library.json', Library.db); J(res, 200, { ok: true, file: f });
    } catch (err) { log('warn', 'Imagem do jogo: ' + err.message); J(res, 422, { error: err.message }); }
  },
  'POST /api/library/lookup': async (req, res) => {
    const b = await body(req, 4096), e = Library.db[b.key]; if (!e || !e.game) return J(res, 404, { error: 'Equipamento não está na biblioteca' });
    if (e.game.sim) return J(res, 422, { error: 'Equipamento do simulador é fictício: não há modelo real para pesquisar' });
    const item = { brand: e.game.brand, model: e.game.model, name: e.game.name, category: e.game.category }, out = {};
    const which = b.provider || 'all';
    if ((which === 'all' || which === 'anthropic') && (b.force || !e.lookups.anthropic)) { try { e.lookups.anthropic = await lookup.anthropicSpecs(item, cfg); } catch (err) { out.anthropicError = err.message; log('warn', 'Busca de ficha: ' + err.message); } }
    if ((which === 'all' || which === 'brave') && (b.force || !e.lookups.brave)) { try { e.lookups.brave = await lookup.braveSearch(item, cfg); } catch (err) { out.braveError = err.message; log('warn', 'Busca de fotos: ' + err.message); } }
    jsave('library.json', Library.db); J(res, 200, Object.assign(out, { item: Library.pub(e) }));
  },
  'POST /api/library/confirmphoto': async (req, res) => {
    const b = await body(req, 8192), e = Library.db[b.key]; if (!e) return J(res, 404, { error: 'Equipamento não está na biblioteca' });
    try {
      const r = await lookup.download(b.url), ext = /png/.test(r.type) ? 'png' : /webp/.test(r.type) ? 'webp' : 'jpg', f = crypto.createHash('md5').update(b.url).digest('hex').slice(0, 16) + '.' + ext;
      fs.writeFileSync(path.join(DATA, 'images', f), r.body);
      e.photos.unshift({ file: f, source: b.page || b.url, url: b.url, official: !!b.official, kind: 'web', confirmedBy: 'operador', at: Date.now() }); jsave('library.json', Library.db); J(res, 200, { ok: true, file: f });
    } catch (err) { J(res, 422, { error: err.message }); }
  },
  'POST /api/library/removephoto': async (req, res) => { const b = await body(req, 4096), e = Library.db[b.key]; if (!e) return J(res, 404, {}); e.photos = e.photos.filter(p => p.file !== b.file); jsave('library.json', Library.db); J(res, 200, { ok: true }); },
  // central (local ou proxy para a remota)
  'POST /api/central/order': async (req, res, who) => { if (who.role !== 'manager' && !cfg.allowOperatorOrders) return J(res, 403, { error: 'Somente gerentes enviam ordens de serviço' }); const b = await body(req, 16384); J(res, 200, CENTRAL ? Central.order(b, who) : await upstream('/central/order', Object.assign(b, { _by: who.operator }))); },
  'POST /api/central/orderstatus': async (req, res, who) => { const b = await body(req, 4096); J(res, 200, CENTRAL ? (Central.updOrder(b.id, b.status, who) || {}) : await upstream('/central/orderstatus', Object.assign(b, { _by: who.operator }))); },
  'POST /api/central/transfer': async (req, res, who) => { const b = await body(req, 8192); const r = CENTRAL ? Central.transfer(b, who) : await upstream('/central/transfer', Object.assign(b, { _by: who.operator })); relayPX({ from: who.operator, machine: last && last.vehicle && last.vehicle.name, ch: 1, kind: 'auto', text: `${b.text || 'Solicitando transbordo'}`, ts: Date.now(), bridge: BRIDGE_ID }, true); J(res, 200, r); },
  'POST /api/central/transferstatus': async (req, res, who) => { const b = await body(req, 4096); J(res, 200, CENTRAL ? (Central.updTransfer(b.id, b.status, who) || {}) : await upstream('/central/transferstatus', Object.assign(b, { _by: who.operator }))); }
};
// endpoints da central remota (ponte com --central) chamados por outras pontes
const centralRoutes = {
  'POST /central/sync': async (req, res) => { const b = await body(req, 1024 * 1024); (b.summaries || []).forEach(s => Central.push(s)); J(res, 200, Object.assign(Central.snapshot(), { px: Central.px.filter(m => m.ts > (b.since || 0)) })); },
  'POST /central/px': async (req, res) => { const b = await body(req, 6 * 1024 * 1024); relayPX(b, false); J(res, 200, { ok: true }); },
  'POST /central/order': async (req, res) => { const b = await body(req, 16384); J(res, 200, Central.order(b, { operator: b._by })); },
  'POST /central/orderstatus': async (req, res) => { const b = await body(req, 4096); J(res, 200, Central.updOrder(b.id, b.status, { operator: b._by }) || {}); },
  'POST /central/transfer': async (req, res) => { const b = await body(req, 8192); J(res, 200, Central.transfer(b, { operator: b._by })); },
  'POST /central/transferstatus': async (req, res) => { const b = await body(req, 4096); J(res, 200, Central.updTransfer(b.id, b.status, { operator: b._by }) || {}); }
};

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Session');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x'), key = req.method + ' ' + url.pathname;
  try {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!APP) { res.writeHead(404); return res.end('App não encontrado (bridge/app/index.html)'); }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return fs.createReadStream(APP).pipe(res);
    }
    if (url.pathname === '/api/ping') return J(res, 200, { ok: true, app: 'onoobi-agro-gps', version: '2.0.0', bridge: BRIDGE_ID, central: CENTRAL, fake: FAKE });
    if (url.pathname.startsWith('/central/')) {
      if (!CENTRAL) return J(res, 404, { error: 'Esta ponte não é uma central' });
      const t = (req.headers.authorization || '').slice(7); if (!cfg.centralToken || t !== cfg.centralToken) return J(res, 401, { error: 'Token da central inválido' });
      const h = centralRoutes[key]; return h ? await h(req, res) : J(res, 404, { error: 'rota' });
    }
    if (url.pathname.startsWith('/lib/img/')) {
      if (!auth(req)) return J(res, 401, { error: 'não autorizado' });
      const f = path.basename(url.pathname), p = path.join(DATA, 'images', f); if (!fs.existsSync(p)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': /png$/.test(f) ? 'image/png' : /webp$/.test(f) ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'max-age=86400' }); return fs.createReadStream(p).pipe(res);
    }
    const h = routes[key]; if (!h) return J(res, 404, { error: 'rota não encontrada' });
    if (key === 'POST /api/pair') return await h(req, res);
    const who = auth(req); if (!who) return J(res, 401, { error: 'Não pareado: informe o PIN mostrado na janela da ponte' });
    await h(req, res, who);
  } catch (e) { log('error', `${key}: ${e.message}`); if (!res.headersSent) J(res, 500, { error: e.message }); }
});

/* ---------------- --fake: o emulador do jogo fala o MESMO protocolo de arquivos ---------------- */
let fake = null;
function fakeSimCmd(b) { const id = Math.max(lastId + 1, Math.floor((Date.now() - EPOCH) / 100)); lastId = id; fake.command({ id, type: 'sim', action: b.action, value: b.value }); pending.set(id, { id, action: 'sim:' + b.action, at: Date.now() }); return id; }
if (FAKE) {
  const SimGame = require(fs.existsSync(path.join(__dirname, 'simgame.js')) ? './simgame.js' : '../shared/simgame.js');
  fake = new SimGame(); let seenSeq = -1, seenCmd = -1;
  const attrs = s => { const o = {}; s.replace(/(\w+)="([^"]*)"/g, (_, k, v) => { o[k] = unescapeXml(v); }); return o; };
  const parseVal = v => v === 'true' ? true : v === 'false' ? false : (v !== '' && !isNaN(+v) ? +v : v);
  setInterval(() => { // "mod" lendo commands.xml
    let txt; try { txt = fs.readFileSync(COMMANDS, 'utf8'); } catch (e) { return; }
    const seq = +(/<commands seq="(\d+)"/.exec(txt) || [])[1]; if (seq === seenSeq) return; seenSeq = seq;
    const d = attrs((/<drive ([^>]*)\/>/.exec(txt) || [])[1] || '');
    fake.drive({ pilot: d.pilot === 'true' ? 1 : 0, tx: +d.tx, tz: +d.tz, speed: +d.speed, engage: +d.engage });
    for (const m of txt.matchAll(/<cmd ([^>]*)\/>/g)) {
      const c = attrs(m[1]), id = +c.id; if (id <= seenCmd) continue; seenCmd = id;
      let value = parseVal(c.value); if (c.speed != null || c.state != null) value = { speed: c.speed != null ? +c.speed : undefined, state: c.state != null ? c.state === '1' : undefined }; if (c.list != null) value = c.list.split(',').map(x => x === '1');
      fake.command({ id, target: isNaN(+c.target) ? c.target : +c.target, action: c.action, value });
    }
  }, 80);
  let lastT = Date.now();
  setInterval(() => { const n = Date.now(), dt = (n - lastT) / 1000; lastT = n; for (let i = 0; i < 4; i++) fake.step(dt / 4); }, 20);
  setInterval(() => { // "mod" gravando telemetry.xml
    const data = fake.telemetry(); data.vehicle.name = data.vehicle.name.replace('(simulador)', '(teste da ponte)');
    const xml = `<?xml version="1.0" encoding="utf-8" standalone="no" ?>\n<telemetry seq="${data.seq}">\n    <json>${esc(JSON.stringify(data)).replace(/>/g, '&gt;')}</json>\n</telemetry>\n`;
    fs.writeFileSync(TELEMETRY + '.tmp', xml); fs.renameSync(TELEMETRY + '.tmp', TELEMETRY);
  }, 100);
}

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\n  ONOOBI AGRO GPS PRO — serviço de comunicação v2' + (FAKE ? '  [--fake: emulador do jogo]' : '') + (CENTRAL ? '  [CENTRAL]' : ''));
  console.log('  Pasta do mod : ' + DIR);
  console.log('  PIN do app   : ' + PIN + (CENTRAL ? '     PIN de gerente: ' + MANAGER_PIN : ''));
  console.log('  No PC        : http://localhost:' + PORT);
  ips.forEach(ip => console.log('  No celular   : http://' + ip + ':' + PORT + '   (mesma rede Wi-Fi)'));
  console.log('');
  log('info', `Ponte iniciada na porta ${PORT} (pasta ${DIR})`);
});
module.exports = { server };
