/* Busca de equipamentos reais na internet.
   Provedores (chaves do próprio usuário em config.json):
   - anthropic: Claude com a ferramenta de busca na web → ficha técnica em JSON,
     cada campo com a URL da fonte, ou null quando não encontrado (nada inventado).
   - brave: busca de imagens e de páginas/manuais (Brave Search API).
   Fotos encontradas são CANDIDATAS: só viram "foto do equipamento" depois que o
   operador confirma que é o modelo exato. */
'use strict';
const https = require('https');

const OFFICIAL = { 'john deere': ['deere.com', 'deere.com.br'], 'case ih': ['caseih.com'], 'new holland': ['newholland.com'], fendt: ['fendt.com'], claas: ['claas.com'],
  'massey ferguson': ['masseyferguson.com'], valtra: ['valtra.com', 'valtra.com.br'], kuhn: ['kuhn.com', 'kuhn.com.br'], amazone: ['amazone.net', 'amazone.de'], horsch: ['horsch.com'],
  lemken: ['lemken.com'], kverneland: ['kvernelandgroup.com', 'ien.kverneland.com'], 'väderstad': ['vaderstad.com'], vaderstad: ['vaderstad.com'], krone: ['krone-agriculture.com'],
  'deutz-fahr': ['deutz-fahr.com'], jcb: ['jcb.com'], kubota: ['kubota.com'], stara: ['stara.com.br'], jacto: ['jacto.com.br'], 'jan': ['jan.com.br'], baldan: ['baldan.com.br'],
  tatu: ['marchesan.com.br'], marchesan: ['marchesan.com.br'], 'kinze': ['kinze.com'], 'great plains': ['greatplainsag.com'], 'bourgault': ['bourgault.com'], mccormick: ['mccormick.it'] };
const FIELDS = ['fabricante', 'nome_completo', 'modelo', 'versao', 'ano', 'potencia_cv', 'potencia_minima_exigida_cv', 'peso_kg', 'dimensoes', 'largura_trabalho_m', 'capacidade_operacional',
  'capacidade_reservatorios', 'velocidade_trabalho_kmh', 'sistema_hidraulico', 'numero_linhas', 'espacamento_linhas_cm', 'tecnologia', 'servicos_compativeis', 'manual_url', 'manutencao'];

function officialDomains(brand) { return OFFICIAL[(brand || '').toLowerCase().trim()] || []; }
function req(url, opts, body) {
  return new Promise((res, rej) => {
    const r = https.request(url, opts, rs => { const ch = []; rs.on('data', d => ch.push(d)); rs.on('end', () => { const b = Buffer.concat(ch); if (rs.statusCode >= 400) return rej(new Error('HTTP ' + rs.statusCode + ': ' + b.toString().slice(0, 300))); res({ body: b, type: rs.headers['content-type'] || '' }); }); });
    r.on('error', rej); r.setTimeout(60000, () => r.destroy(new Error('Tempo esgotado'))); if (body) r.write(body); r.end();
  });
}

async function anthropicSpecs(item, cfg) {
  const key = cfg.anthropicKey || process.env.ANTHROPIC_API_KEY; if (!key) throw new Error('Sem chave: defina "anthropicKey" em config.json para a ficha técnica automática');
  const doms = officialDomains(item.brand);
  const prompt = `Pesquise o equipamento agrícola REAL "${item.brand || ''} ${item.model || item.name}" (categoria no jogo: ${item.category || 'desconhecida'}).
Priorize nesta ordem: site oficial do fabricante${doms.length ? ' (' + doms.join(', ') + ')' : ''}, catálogos técnicos e manuais de operação. Revendas e blogs só se nada oficial existir.
Responda SOMENTE com um objeto JSON com estas chaves: ${FIELDS.join(', ')}.
Cada valor deve ser {"valor": <texto ou número>, "fonte": "<URL exata da página onde o dado aparece>"} ou null.
Regras: nunca estime nem complete com valores típicos; se o dado não aparecer numa fonte para ESTE modelo exato, use null. Se o modelo não existir na vida real (equipamento fictício do jogo), responda {"modelo_real_encontrado": false}.
Inclua também "modelo_real_encontrado": true|false e "observacao" curta.`;
  const body = JSON.stringify({ model: cfg.anthropicModel || 'claude-sonnet-5-5', max_tokens: 2500, tools: [{ type: cfg.anthropicSearchTool || 'web_search_20250305', name: 'web_search', max_uses: 6 }], messages: [{ role: 'user', content: prompt }] });
  const r = await req('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' } }, body);
  const j = JSON.parse(r.body.toString()); const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
  const m = text.match(/\{[\s\S]*\}/); if (!m) throw new Error('Resposta sem JSON');
  const spec = JSON.parse(m[0]);
  // remove qualquer campo sem fonte (não aceitamos dado sem origem)
  for (const k of Object.keys(spec)) { const v = spec[k]; if (v && typeof v === 'object' && !Array.isArray(v) && ('valor' in v) && !/^https?:\/\//.test(v.fonte || '')) spec[k] = null; }
  return { provider: 'anthropic', fetchedAt: Date.now(), spec };
}

async function braveSearch(item, cfg) {
  const key = cfg.braveKey || process.env.BRAVE_API_KEY; if (!key) throw new Error('Sem chave: defina "braveKey" em config.json para fotos e manuais');
  const q = `${item.brand || ''} ${item.model || item.name}`.trim(), doms = officialDomains(item.brand), H = { headers: { Accept: 'application/json', 'X-Subscription-Token': key } };
  const img = JSON.parse((await req('https://api.search.brave.com/res/v1/images/search?count=20&safesearch=strict&q=' + encodeURIComponent(q), H)).body.toString());
  const web = JSON.parse((await req('https://api.search.brave.com/res/v1/web/search?count=10&q=' + encodeURIComponent(q + ' manual especificações técnicas'), H)).body.toString());
  const isOfficial = u => { try { const h = new URL(u).hostname; return doms.some(d => h === d || h.endsWith('.' + d)); } catch (e) { return false; } };
  const photos = (img.results || []).map(r => ({ url: r.properties && r.properties.url || r.thumbnail && r.thumbnail.src, thumb: r.thumbnail && r.thumbnail.src, page: r.url, title: r.title, official: isOfficial(r.url) }))
    .filter(p => p.url).sort((a, b) => b.official - a.official).slice(0, 12);
  const links = ((web.web && web.web.results) || []).map(r => ({ url: r.url, title: r.title, official: isOfficial(r.url), manual: /manual|\.pdf/i.test(r.url + ' ' + r.title) }))
    .sort((a, b) => (b.official - a.official) || (b.manual - a.manual));
  return { provider: 'brave', fetchedAt: Date.now(), query: q, photos, links };
}

async function download(url) { const r = await req(url, { method: 'GET', headers: { 'User-Agent': 'ONOOBI-Agro-GPS-Pro/2.0' } }); if (!/^image\//.test(r.type)) throw new Error('A URL não é uma imagem'); return r; }
module.exports = { anthropicSpecs, braveSearch, download, officialDomains, FIELDS };
