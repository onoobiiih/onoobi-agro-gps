'use strict';
/* Cliente PostgreSQL mínimo (sem dependências): SCRAM-SHA-256/MD5, SSL opcional,
   consultas com parâmetros pelo protocolo estendido, resultados em texto. */
const net = require('net'), tls = require('tls'), crypto = require('crypto');

class PG {
  constructor(url) {
    const u = new URL(url);
    this.cfg = { host: u.hostname, port: +u.port || 5432, user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), database: decodeURIComponent(u.pathname.slice(1)) || 'postgres',
      ssl: /sslmode=(require|verify)/.test(u.search) || (/\.render\.com$/.test(u.hostname) && !/sslmode=disable/.test(u.search)) };
    this.buf = Buffer.alloc(0); this.queue = []; this.cur = null; this.ready = null;
  }
  connect() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      this.onReady = resolve; this.onFail = e => { this.ready = null; reject(e); };
      const sock = net.connect(this.cfg.port, this.cfg.host);
      sock.on('error', e => this.fail(e));
      const start = s => { this.sock = s; s.on('data', d => this.data(d)); s.on('error', e => this.fail(e)); s.on('close', () => this.fail(new Error('Conexão com o banco encerrada'))); this.startup(); };
      sock.once('connect', () => {
        if (!this.cfg.ssl) return start(sock);
        const r = Buffer.alloc(8); r.writeInt32BE(8, 0); r.writeInt32BE(80877103, 4); sock.write(r);
        sock.once('data', d => { if (d[0] !== 83) return this.fail(new Error('Banco não aceita SSL')); start(tls.connect({ socket: sock, servername: this.cfg.host, rejectUnauthorized: false })); });
      });
    });
    return this.ready;
  }
  fail(e) { const q = this.cur; this.cur = null; this.ready = null; this.sock = null; if (this.onFail && !this.isReady) { const f = this.onFail; this.onFail = null; f(e); } this.isReady = false; if (q) q.reject(e); for (const x of this.queue.splice(0)) x.reject(e); }
  send(type, body) { const h = Buffer.alloc(type ? 5 : 4); let o = 0; if (type) h.write(type, o++); h.writeInt32BE(body.length + 4, o); this.sock.write(Buffer.concat([h, body])); }
  startup() {
    const kv = Buffer.from(`user\0${this.cfg.user}\0database\0${this.cfg.database}\0client_encoding\0UTF8\0\0`), v = Buffer.alloc(4); v.writeInt32BE(196608, 0);
    this.send(null, Buffer.concat([v, kv]));
  }
  data(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 5) { const len = this.buf.readInt32BE(1); if (this.buf.length < len + 1) break; const t = String.fromCharCode(this.buf[0]), b = this.buf.subarray(5, len + 1); this.buf = this.buf.subarray(len + 1); try { this.msg(t, b); } catch (e) { this.fail(e); } }
  }
  msg(t, b) {
    if (t === 'R') return this.auth(b);
    if (t === 'Z') { if (!this.isReady) { this.isReady = true; this.onReady(); } else if (this.cur) { const q = this.cur; this.cur = null; q.err ? q.reject(q.err) : q.resolve({ rows: q.rows, count: q.count }); } return this.next(); }
    if (t === 'E') { const f = {}; let o = 0; while (o < b.length && b[o]) { const c = String.fromCharCode(b[o]); const e = b.indexOf(0, o + 1); f[c] = b.toString('utf8', o + 1, e); o = e + 1; } const err = new Error(f.M || 'Erro no banco'); err.code = f.C; if (this.cur) this.cur.err = err; else if (!this.isReady) this.fail(err); return; }
    if (t === 'T') { const n = b.readInt16BE(0); let o = 2; const cols = []; for (let i = 0; i < n; i++) { const e = b.indexOf(0, o); cols.push(b.toString('utf8', o, e)); o = e + 1 + 18; } if (this.cur) this.cur.cols = cols; return; }
    if (t === 'D') { const n = b.readInt16BE(0); let o = 2; const row = {}; for (let i = 0; i < n; i++) { const l = b.readInt32BE(o); o += 4; row[this.cur.cols[i]] = l < 0 ? null : b.toString('utf8', o, o + l); if (l > 0) o += l; } this.cur.rows.push(row); return; }
    if (t === 'C') { const m = b.toString('utf8', 0, b.length - 1).match(/(\d+)$/); if (this.cur) this.cur.count = m ? +m[1] : 0; }
  }
  auth(b) {
    const code = b.readInt32BE(0), pw = this.cfg.password;
    if (code === 0) return;
    if (code === 3) return this.send('p', Buffer.from(pw + '\0'));
    if (code === 5) { const md5 = s => crypto.createHash('md5').update(s).digest('hex'); return this.send('p', Buffer.from('md5' + md5(Buffer.concat([Buffer.from(md5(pw + this.cfg.user)), b.subarray(4, 8)])) + '\0')); }
    if (code === 10) { this.nonce = crypto.randomBytes(18).toString('base64'); this.first = 'n=*,r=' + this.nonce; const mech = Buffer.from('SCRAM-SHA-256\0'), msg = Buffer.from('n,,' + this.first), l = Buffer.alloc(4); l.writeInt32BE(msg.length, 0); return this.send('p', Buffer.concat([mech, l, msg])); }
    if (code === 11) {
      const sf = b.toString('utf8', 4), a = Object.fromEntries(sf.split(',').map(x => [x[0], x.slice(2)]));
      if (!a.r.startsWith(this.nonce)) throw new Error('SCRAM: nonce inválido');
      const salted = crypto.pbkdf2Sync(pw, Buffer.from(a.s, 'base64'), +a.i, 32, 'sha256'), hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
      const ck = hmac(salted, 'Client Key'), sk = crypto.createHash('sha256').update(ck).digest(), fin = 'c=biws,r=' + a.r, am = this.first + ',' + sf + ',' + fin;
      const sig = hmac(sk, am), proof = Buffer.from(ck.map((x, i) => x ^ sig[i])); this.serverSig = hmac(hmac(salted, 'Server Key'), am).toString('base64');
      return this.send('p', Buffer.from(fin + ',p=' + proof.toString('base64')));
    }
    if (code === 12) { const v = b.toString('utf8', 4).match(/v=([^,]+)/); if (!v || v[1] !== this.serverSig) throw new Error('SCRAM: servidor não confirmou'); return; }
    throw new Error('Autenticação do banco não suportada: ' + code);
  }
  query(text, params = []) { return this.connect().then(() => new Promise((resolve, reject) => { this.queue.push({ text, params, resolve, reject, rows: [], cols: [] }); this.next(); })); }
  next() {
    if (this.cur || !this.isReady || !this.queue.length) return; const q = this.cur = this.queue.shift();
    const z = s => Buffer.from(s + '\0'), i16 = n => { const x = Buffer.alloc(2); x.writeInt16BE(n, 0); return x; }, i32 = n => { const x = Buffer.alloc(4); x.writeInt32BE(n, 0); return x; };
    this.send('P', Buffer.concat([z(''), z(q.text), i16(0)]));
    const ps = q.params.map(v => v == null ? i32(-1) : (() => { const d = Buffer.from(typeof v === 'object' ? JSON.stringify(v) : String(v)); return Buffer.concat([i32(d.length), d]); })());
    this.send('B', Buffer.concat([z(''), z(''), i16(0), i16(q.params.length), ...ps, i16(0)]));
    this.send('D', Buffer.concat([Buffer.from('P'), z('')])); this.send('E', Buffer.concat([z(''), i32(0)])); this.send('S', Buffer.alloc(0));
  }
  end() { try { this.send('X', Buffer.alloc(0)); this.sock.end(); } catch (e) {} }
}
module.exports = PG;
