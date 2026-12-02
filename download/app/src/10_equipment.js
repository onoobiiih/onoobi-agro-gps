/* =====================================================================
   Smart Equipment Recognition (lado do app) + biblioteca + fotos
   - Tudo que o jogo informa entra sozinho na biblioteca (sem recadastro).
   - Especificações do fabricante só aparecem com a URL da fonte.
   - Fotos da internet são candidatas até o operador confirmar o modelo exato.
   ===================================================================== */
const POS_NAMES = { front: 'Dianteiro', rear: 'Traseiro', trailed: 'Rebocado' };
const CAP_NAMES = { engine: 'Motor', lights: 'Faróis', 'light.road': 'Farol de estrada', 'light.workFront': 'Farol de trabalho dianteiro', 'light.workBack': 'Farol de trabalho traseiro', 'light.highBeam': 'Farol alto',
  beacon: 'Giroflex', turnLights: 'Setas e pisca-alerta', horn: 'Buzina', cruise: 'Controle de velocidade', pilot: 'Piloto automático do app', fourWD: 'Tração 4x4', diffFront: 'Bloqueio do diferencial dianteiro', diffRear: 'Bloqueio do diferencial traseiro', tirePressure: 'Pressão dos pneus',
  lower: 'Levantar/abaixar', turnOn: 'Ligar/desligar (inclui TDP)', fold: 'Dobrar/desdobrar', cover: 'Abrir/fechar tampas', pipe: 'Tubo de descarga', discharge: 'Descarga', sections: 'Seções nativas' };
const SPEC_LABELS = { fabricante: 'Fabricante', nome_completo: 'Nome completo', modelo: 'Modelo', versao: 'Versão', ano: 'Ano', potencia_cv: 'Potência (cv)', potencia_minima_exigida_cv: 'Potência mínima exigida (cv)',
  peso_kg: 'Peso (kg)', dimensoes: 'Dimensões', largura_trabalho_m: 'Largura de trabalho (m)', capacidade_operacional: 'Capacidade operacional', capacidade_reservatorios: 'Reservatórios', velocidade_trabalho_kmh: 'Velocidade de trabalho (km/h)',
  sistema_hidraulico: 'Sistema hidráulico', numero_linhas: 'Número de linhas', espacamento_linhas_cm: 'Espaçamento entre linhas (cm)', tecnologia: 'Tecnologia', servicos_compativeis: 'Serviços compatíveis', manual_url: 'Manual de operação', manutencao: 'Manutenção' };

const Equip = {
  lib: S.source === 'sim' ? Store.get('library', {}) : {}, keyOf: o => (o && (o.configFile || o.name) || '').replace(/\\/g, '/'),
  all() { return [T.vehicle, ...T.impls].filter(Boolean); },
  byId(id) { return id === 'vehicle' ? T.vehicle : T.impls.find(i => i.id === id || String(i.id) === String(id)); },
  observe() { // modo simulador: biblioteca local (na ponte é o servidor que guarda)
    if (S.source !== 'sim') return this.refresh();
    let ch = false;
    for (const o of this.all()) { const k = this.keyOf(o); if (!this.lib[k]) { this.lib[k] = { key: k, firstSeen: Date.now(), photos: [], lookups: {} }; ch = true; } const e = this.lib[k]; e.lastSeen = Date.now(); e.game = { name: o.name, brand: o.brand, model: o.model, category: o.category, power: o.power, width: o.workWidth || o.width, configs: o.configs, caps: o.caps, fill: (o.fillUnits || []).map(f => ({ type: f.type, title: f.title, cap: f.cap })), sim: !!o.sim, position: o.position }; }
    if (ch) this.save(); Bus.emit('library');
  },
  save() { if (S.source === 'sim') Store.set('library', this.lib); },
  async refresh() { if (S.source !== 'bridge' || !Link.connected) return; try { const j = await Link.api('/api/library'); this.lib = {}; j.items.forEach(i => this.lib[i.key] = i); Bus.emit('library'); } catch (e) {} },
  entry(o) { return this.lib[this.keyOf(o)] || null; },
  photo(o) { // prioridade: enviada pelo usuário > confirmada da web > catálogo do jogo
    const e = this.entry(o); if (!e || !e.photos || !e.photos.length) return null;
    const p = e.photos.find(x => x.kind === 'user') || e.photos.find(x => x.kind === 'web') || e.photos[0];
    return { src: p.data || Link.imgUrl(p.file), source: p.source, kind: p.kind };
  },
  async upload(o, file) {
    const data = await new Promise((res, rej) => { const img = new Image(), url = URL.createObjectURL(file); img.onload = () => { const s = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.86)); URL.revokeObjectURL(url); }; img.onerror = rej; img.src = url; });
    const k = this.keyOf(o);
    if (S.source === 'sim') { const e = this.lib[k]; e.photos = [{ data, source: 'Foto enviada pelo usuário', kind: 'user', at: Date.now() }].concat(e.photos.filter(p => p.kind !== 'user')); if (!this.save() && !Store.set('library', this.lib)) toast('Armazenamento do navegador cheio', 'warn'); Bus.emit('library'); return; }
    await Link.api('/api/library/photo', { key: k, data }); await this.refresh();
  },
  async removePhoto(o, p) { const k = this.keyOf(o); if (S.source === 'sim') { this.lib[k].photos = this.lib[k].photos.filter(x => x !== p); this.save(); Bus.emit('library'); return; } await Link.api('/api/library/removephoto', { key: k, file: p.file }); await this.refresh(); },
  async gameImage(o) { if (S.source === 'sim') throw new Error('No simulador não há imagem de catálogo do jogo'); await Link.api('/api/library/gameimage', { key: this.keyOf(o) }); await this.refresh(); },
  async lookup(o, provider, force) {
    if (o.sim) throw new Error('Equipamento fictício do simulador: não há modelo real para pesquisar.');
    if (S.source !== 'bridge') throw new Error('A busca na internet roda na ponte (PC).');
    const r = await Link.api('/api/library/lookup', { key: this.keyOf(o), provider, force }); this.lib[r.item.key] = r.item; Bus.emit('library'); return r;
  },
  async confirmPhoto(o, cand) { await Link.api('/api/library/confirmphoto', { key: this.keyOf(o), url: cand.url, page: cand.page, official: cand.official }); await this.refresh(); },
  /* operações compatíveis com o conjunto atual (para o seletor manual) */
  compatibleOps() { const set = new Set(); this.all().forEach(o => { const ci = catInfo(o.category, o.fillUnits); if (ci.op !== 'deslocamento') set.add(ci.op); if (/sow|seed|plant/i.test(o.category || '')) { set.add('plantio'); set.add('semeadura'); } if (/spread/i.test(o.category || '')) { set.add('adubacao'); set.add('calcario'); } if (/disc|harrow|cultiv/i.test(o.category || '')) { set.add('gradagem'); set.add('preparo'); } }); return [...set]; },
  /* vista técnica: desenho próprio em linhas com as medidas que o JOGO informou */
  techSVG(o) {
    const isVeh = o === T.vehicle, w = o.workWidth || o.width || 0, combine = /harvester|combine/i.test(o.category || '');
    const lbl = (x, y, t, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" fill="#A5A5A5" font-size="11">${esc(t)}</text>`;
    if (isVeh) return `<svg viewBox="0 0 320 200" class="tech"><g fill="none" stroke="#fff" stroke-width="1.3"><rect x="${combine ? 95 : 110}" y="40" width="${combine ? 130 : 100}" height="${combine ? 120 : 110}" rx="8"/><rect x="${combine ? 125 : 130}" y="${combine ? 46 : 70}" width="${combine ? 70 : 60}" height="40" rx="4" stroke="#A5A5A5"/>
      <rect x="80" y="${combine ? 50 : 112}" width="24" height="${combine ? 60 : 50}" rx="5"/><rect x="${combine ? 216 : 216}" y="${combine ? 50 : 112}" width="24" height="${combine ? 60 : 50}" rx="5"/><rect x="${combine ? 96 : 94}" y="${combine ? 132 : 36}" width="18" height="30" rx="4"/><rect x="${combine ? 206 : 208}" y="${combine ? 132 : 36}" width="18" height="30" rx="4"/></g>
      <path d="M160 18 l-6 10 h12z" fill="#fff"/>${lbl(160, 192, (o.power ? o.power + ' cv · ' : '') + (o.maxSpeed ? 'máx. ' + o.maxSpeed + ' km/h' : 'dados do FS25'))}${lbl(160, 14, 'frente')}</svg>`;
    const W = Math.min(280, Math.max(60, w * 11));
    return `<svg viewBox="0 0 320 200" class="tech"><g fill="none" stroke="#fff" stroke-width="1.3"><rect x="${160 - W / 2}" y="80" width="${W}" height="40" rx="6"/>${o.fold ? `<line x1="${160 - 30}" y1="80" x2="${160 - 30}" y2="120" stroke="#A5A5A5" stroke-dasharray="3 3"/><line x1="${160 + 30}" y1="80" x2="${160 + 30}" y2="120" stroke="#A5A5A5" stroke-dasharray="3 3"/>` : ''}
      <line x1="160" y1="40" x2="160" y2="80"/><circle cx="160" cy="38" r="4"/></g><g stroke="#A5A5A5"><line x1="${160 - W / 2}" y1="140" x2="${160 + W / 2}" y2="140"/><line x1="${160 - W / 2}" y1="134" x2="${160 - W / 2}" y2="146"/><line x1="${160 + W / 2}" y1="134" x2="${160 + W / 2}" y2="146"/></g>
      ${lbl(160, 160, w ? `largura de trabalho no FS25: ${fmt(w, 2)} m` : 'sem largura de trabalho')}${lbl(160, 30, POS_NAMES[o.position] || '')}${(o.fillUnits || []).length ? lbl(160, 184, o.fillUnits.map(f => `${f.title || f.type}: ${fmt(f.cap, 0)} L`).join(' · ')) : ''}</svg>`;
  }
};
Bus.on('equipment', () => Equip.observe());
