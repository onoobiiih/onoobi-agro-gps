'use strict';
/* Dados do site: coleções (pedidos, licenças, configurações, eventos).
   Com DATABASE_URL → PostgreSQL (tabela onoobi_site_kv, convive com outros projetos no mesmo banco).
   Sem DATABASE_URL → arquivo JSON em DATA_DIR (bom para testes; no Render grátis o disco é apagado a cada deploy). */
const fs = require('fs'), path = require('path'), PG = require('./pg');
const TABLE = 'onoobi_site_kv';

class Store {
  constructor(opts = {}) { this.url = opts.databaseUrl || null; this.dir = opts.dataDir || path.join(__dirname, '..', 'data'); this.mem = {}; this.writing = Promise.resolve(); }
  async init() {
    if (this.url) {
      this.db = new PG(this.url);
      await this.db.query(`create table if not exists ${TABLE} (col text not null, id text not null, data jsonb not null, updated timestamptz not null default now(), primary key (col, id))`);
      for (const r of (await this.db.query(`select col, id, data from ${TABLE}`)).rows) (this.mem[r.col] || (this.mem[r.col] = {}))[r.id] = JSON.parse(r.data);
      this.kind = 'postgres';
    } else {
      fs.mkdirSync(this.dir, { recursive: true }); this.file = path.join(this.dir, 'site.json');
      try { this.mem = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { this.mem = {}; }
      this.kind = 'arquivo';
    }
    return this;
  }
  get(col, id) { const c = this.mem[col]; return c && c[id] ? JSON.parse(JSON.stringify(c[id])) : null; }
  list(col) { return Object.values(this.mem[col] || {}).map(x => JSON.parse(JSON.stringify(x))); }
  find(col, fn) { return this.list(col).find(fn) || null; }
  async put(col, id, data) {
    (this.mem[col] || (this.mem[col] = {}))[id] = JSON.parse(JSON.stringify(data));
    if (this.db) await this.db.query(`insert into ${TABLE} (col, id, data, updated) values ($1, $2, $3, now()) on conflict (col, id) do update set data = excluded.data, updated = now()`, [col, id, JSON.stringify(data)]);
    else { this.writing = this.writing.then(() => { const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this.mem)); fs.renameSync(tmp, this.file); }); await this.writing; }
    return data;
  }
  async update(col, id, fn) { const cur = this.get(col, id); if (!cur) return null; const nx = fn(cur) || cur; await this.put(col, id, nx); return nx; }
  async event(type, data) { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await this.put('events', id, Object.assign({ type, at: Date.now() }, data)); }
}
module.exports = Store;
