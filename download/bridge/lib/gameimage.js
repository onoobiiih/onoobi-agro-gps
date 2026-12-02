/* Imagem de catálogo do próprio jogo (store image) → PNG.
   Lê arquivos soltos ou dentro do .zip do mod (sem dependências) e decodifica
   DDS sem compressão, DXT1 (BC1), DXT3 (BC2) e DXT5 (BC3). BC7 não é suportado. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

/* ---------- ZIP (diretório central + inflate) ---------- */
function readZipEntry(zipPath, inner) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('ZIP inválido');
  const n = buf.readUInt16LE(eocd + 10); let off = buf.readUInt32LE(eocd + 16);
  const want = inner.replace(/\\/g, '/').toLowerCase();
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10), csize = buf.readUInt32LE(off + 20), nlen = buf.readUInt16LE(off + 28), elen = buf.readUInt16LE(off + 30), clen = buf.readUInt16LE(off + 32), lho = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nlen).toString('utf8');
    if (name.toLowerCase() === want) {
      const ln = buf.readUInt16LE(lho + 26), le = buf.readUInt16LE(lho + 28), start = lho + 30 + ln + le, data = buf.slice(start, start + csize);
      if (method === 0) return data; if (method === 8) return zlib.inflateRawSync(data); throw new Error('Compressão ZIP não suportada: ' + method);
    }
    off += 46 + nlen + elen + clen;
  }
  throw new Error('Arquivo não encontrado no ZIP: ' + inner);
}

/* ---------- DDS ---------- */
function c565(c) { return [((c >> 11) & 31) * 255 / 31 | 0, ((c >> 5) & 63) * 255 / 63 | 0, (c & 31) * 255 / 31 | 0]; }
function decodeDDS(buf) {
  if (buf.readUInt32LE(0) !== 0x20534444) throw new Error('Não é DDS');
  const h = buf.readUInt32LE(12), w = buf.readUInt32LE(16), pfFlags = buf.readUInt32LE(80), four = buf.toString('ascii', 84, 88), bits = buf.readUInt32LE(88);
  let off = 128; const out = Buffer.alloc(w * h * 4);
  if (four === 'DX10') throw new Error('DDS DX10/BC7 não suportado — use uma foto enviada');
  if (pfFlags & 0x4) {
    if (!['DXT1', 'DXT3', 'DXT5'].includes(four)) throw new Error('Formato DDS não suportado: ' + four);
    const bs = four === 'DXT1' ? 8 : 16;
    for (let by = 0; by < Math.ceil(h / 4); by++) for (let bx = 0; bx < Math.ceil(w / 4); bx++) {
      const a = new Array(16).fill(255);
      if (four === 'DXT3') { for (let i = 0; i < 16; i++) a[i] = ((buf[off + (i >> 1)] >> ((i & 1) * 4)) & 15) * 17; off += 8; }
      if (four === 'DXT5') {
        const a0 = buf[off], a1 = buf[off + 1], pal = [a0, a1]; for (let i = 2; i < 8; i++) pal.push(a0 > a1 ? ((8 - i) * a0 + (i - 1) * a1) / 7 | 0 : i < 6 ? ((6 - i) * a0 + (i - 1) * a1) / 5 | 0 : (i === 6 ? 0 : 255));
        let bitsA = 0n; for (let i = 0; i < 6; i++) bitsA |= BigInt(buf[off + 2 + i]) << BigInt(8 * i);
        for (let i = 0; i < 16; i++) a[i] = pal[Number((bitsA >> BigInt(3 * i)) & 7n)]; off += 8;
      }
      const c0 = buf.readUInt16LE(off), c1 = buf.readUInt16LE(off + 2), idx = buf.readUInt32LE(off + 4), p = [c565(c0), c565(c1)];
      if (c0 > c1 || four !== 'DXT1') { p.push(p[0].map((v, i) => (2 * v + p[1][i]) / 3 | 0)); p.push(p[0].map((v, i) => (v + 2 * p[1][i]) / 3 | 0)); }
      else { p.push(p[0].map((v, i) => (v + p[1][i]) / 2 | 0)); p.push([0, 0, 0]); }
      for (let i = 0; i < 16; i++) {
        const x = bx * 4 + (i & 3), y = by * 4 + (i >> 2); if (x >= w || y >= h) continue;
        const ci = (idx >> (2 * i)) & 3, o = (y * w + x) * 4, col = p[ci];
        out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = four === 'DXT1' && c0 <= c1 && ci === 3 ? 0 : a[i];
      }
      off += 8;
    }
  } else if (bits === 32) {
    const rm = buf.readUInt32LE(92), gm = buf.readUInt32LE(96), bm = buf.readUInt32LE(100), am = buf.readUInt32LE(104);
    const sh = m => { let s = 0; if (!m) return -1; while (!((m >>> s) & 1)) s++; return s; }, sr = sh(rm), sg = sh(gm), sb = sh(bm), sa = sh(am);
    for (let i = 0; i < w * h; i++) { const px = buf.readUInt32LE(off + i * 4); out[i * 4] = (px & rm) >>> sr; out[i * 4 + 1] = (px & gm) >>> sg; out[i * 4 + 2] = (px & bm) >>> sb; out[i * 4 + 3] = sa < 0 ? 255 : (px & am) >>> sa; }
  } else throw new Error('DDS sem compressão de ' + bits + ' bits não suportado');
  return { w, h, rgba: out };
}

/* ---------- PNG ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function encodePNG({ w, h, rgba }) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/* Resolve o caminho da imagem da loja: "$data/…" (pasta do jogo) ou dentro do mod */
function loadStoreImage(imageFile, modName, cfg) {
  if (!imageFile) throw new Error('O jogo não informou imagem de catálogo');
  let rel = imageFile.replace(/\\/g, '/'), data = null; const tries = [];
  const variants = p => [p, p.replace(/\.png$/i, '.dds'), p.replace(/\.dds$/i, '.png')];
  if (rel.startsWith('$data/')) {
    if (!cfg.gameDir) throw new Error('Configure "gameDir" (pasta de instalação do FS25) em config.json');
    for (const v of variants(path.join(cfg.gameDir, 'data', rel.slice(6)))) { tries.push(v); if (fs.existsSync(v)) { data = fs.readFileSync(v); rel = v; break; } }
  } else if (modName && cfg.modsDir) {
    const zip = path.join(cfg.modsDir, modName + '.zip'), dir = path.join(cfg.modsDir, modName);
    const inner = rel.replace(/^\$moddir\$[^/]+\//i, '').replace(/^.*?\/mods\/[^/]+\//i, '');
    for (const v of variants(inner)) {
      if (fs.existsSync(zip)) { try { data = readZipEntry(zip, v); rel = v; break; } catch (e) { tries.push(zip + ':' + v); } }
      else if (fs.existsSync(path.join(dir, v))) { data = fs.readFileSync(path.join(dir, v)); rel = v; break; }
    }
  }
  if (!data) throw new Error('Imagem de catálogo não acessível (' + (tries[0] || imageFile) + ')');
  if (/\.png$/i.test(rel) || data.readUInt32BE(0) === 0x89504e47) return data;
  return encodePNG(decodeDDS(data));
}
module.exports = { loadStoreImage, decodeDDS, encodePNG, readZipEntry };
