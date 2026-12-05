/**
 * Harici grafik bağımlılığı olmadan 256x256 piksel boyutunda yumuşak kenarlı
 * (anti-aliased) zümrüt yeşili + hilal motifli uygulama ikonu (icon.png ve icon.ico) üretir.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createPngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Yuvarlatılmış kare (rounded box) işaretli mesafe fonksiyonu (SDF).
 */
function roundedBoxSdf(px, py, halfW, halfH, radius) {
  const qx = Math.abs(px) - (halfW - radius);
  const qy = Math.abs(py) - (halfH - radius);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - radius;
}

/**
 * 256x256 RGBA PNG tamponu oluşturur.
 */
function buildIconPng(size = 256) {
  const rawRows = [];
  const half = size / 2;

  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    row[0] = 0;

    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5 - half;
      const py = y + 0.5 - half;

      // Dış yuvarlatılmış kare konturu (yarıçap 54px, 10px iç kenar boşluğu)
      const boxDist = roundedBoxSdf(px, py, half - 10, half - 10, 54);
      const boxAlpha = 1 - smoothstep(-1.2, 1.2, boxDist);

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (boxAlpha > 0.001) {
        // Derin zümrüt radyal gradyan (#059669 üst-sol -> #022c22 alt-sağ)
        const gradDist = clamp01(Math.hypot(px + 34, py + 42) / 230);
        r = 10 * (1 - gradDist) + 2 * gradDist;
        g = 135 * (1 - gradDist) + 44 * gradDist;
        b = 98 * (1 - gradDist) + 34 * gradDist;

        // İnce parlak iç çerçeve parıltısı
        const rimFactor =
          smoothstep(-6.5, -2.5, boxDist) * (1 - smoothstep(-1.5, 0.8, boxDist));
        r = r * (1 - rimFactor * 0.45) + 52 * (rimFactor * 0.45);
        g = g * (1 - rimFactor * 0.45) + 211 * (rimFactor * 0.45);
        b = b * (1 - rimFactor * 0.45) + 153 * (rimFactor * 0.45);

        // Hilal SDF: büyük daire - kaydırılmış iç daire
        const outerMoonDist = Math.hypot(px + 10, py) - 66;
        const innerCutDist = Math.hypot(px - 22, py + 12) - 54;
        const crescentDist = Math.max(outerMoonDist, -innerCutDist);
        const crescentAlpha = 1 - smoothstep(-1.4, 1.4, crescentDist);

        // Hilalin açıklığında zarif yıldız/elmas parıltısı
        const sx = px - 38;
        const sy = py + 14;
        const diamondDist = (Math.abs(sx) + Math.abs(sy)) * 0.78 - 13;
        const starGlow = 1 - smoothstep(-1.2, 1.4, diamondDist);

        const fgAlpha = clamp01(Math.max(crescentAlpha, starGlow));
        if (fgAlpha > 0.001) {
          // Sıcak krem/altın beyaz (#f0fdf4 -> #fef3c7 karışımı)
          const fgR = 242;
          const fgG = 250;
          const fgB = 236;
          r = r * (1 - fgAlpha) + fgR * fgAlpha;
          g = g * (1 - fgAlpha) + fgG * fgAlpha;
          b = b * (1 - fgAlpha) + fgB * fgAlpha;
        }

        a = boxAlpha * 255;
      }

      const offset = 1 + x * 4;
      row[offset] = Math.round(r);
      row[offset + 1] = Math.round(g);
      row[offset + 2] = Math.round(b);
      row[offset + 3] = Math.round(a);
    }

    rawRows.push(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const compressedData = zlib.deflateSync(Buffer.concat(rawRows), { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    createPngChunk('IHDR', ihdr),
    createPngChunk('IDAT', compressedData),
    createPngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * 256x256 PNG tamponunu standart Windows Vista+ PNG-in-ICO kapsayıcısına sarar.
 */
function wrapPngInIco(pngBuffer) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: ICO
  header.writeUInt16LE(1, 4); // Image count: 1

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 0 = 256px genişlik
  entry[1] = 0; // 0 = 256px yükseklik
  entry[2] = 0; // Palette count
  entry[3] = 0; // Reserved
  entry.writeUInt16LE(1, 4); // Color planes
  entry.writeUInt16LE(32, 6); // Bits per pixel
  entry.writeUInt32LE(pngBuffer.length, 8); // PNG byte boyutu
  entry.writeUInt32LE(22, 12); // Veri başlangıç ofseti (6 + 16)

  return Buffer.concat([header, entry, pngBuffer]);
}

function generateIcons() {
  const buildDir = path.resolve(__dirname, '../build');
  fs.mkdirSync(buildDir, { recursive: true });

  const pngBuffer = buildIconPng(256);
  const icoBuffer = wrapPngInIco(pngBuffer);

  const pngPath = path.join(buildDir, 'icon.png');
  const icoPath = path.join(buildDir, 'icon.ico');

  fs.writeFileSync(pngPath, pngBuffer);
  fs.writeFileSync(icoPath, icoBuffer);

  console.log(`Uygulama ikonu üretildi: ${icoPath} (${icoBuffer.length} bayt)`);
}

if (require.main === module) {
  generateIcons();
}

module.exports = { generateIcons };
