import { nativeImage, type NativeImage } from 'electron';
import * as zlib from 'node:zlib';

/**
 * PNG yığınları (chunk) için CRC32 hesaplayıcısı.
 */
function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i]!;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createPngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  const crcValue = crc32(Buffer.concat([typeBuffer, data]));
  crcBuffer.writeUInt32BE(crcValue, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

/**
 * Harici bir ikon dosyasına bağımlı kalmadan 32x32 piksel boyutunda,
 * zümrüt yeşili dairesel zemin üzerinde açık renkli hilal içeren geçerli PNG ikonu üretir.
 * Windows Sistem Tepsisi (System Tray) ve pencere ikonu asla boş kalmaz.
 */
export function createTrayIcon(): NativeImage {
  const size = 32;
  const rawRows: Buffer[] = [];
  const center = (size - 1) / 2;
  const outerRadius = 14.5;

  for (let y = 0; y < size; y += 1) {
    // Her PNG tarama satırı 1 bayt filtre tipi (0 = None) ile başlar
    const row = Buffer.alloc(1 + size * 4);
    row[0] = 0;

    for (let x = 0; x < size; x += 1) {
      const dx = x - center;
      const dy = y - center;
      const dist = Math.hypot(dx, dy);

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (dist <= outerRadius) {
        // Zümrüt yeşili arka plan (#059669)
        r = 5;
        g = 150;
        b = 105;
        a = 255;

        // Hilal geometrisi: dış daire içi + kaydırılmış iç daire dışı
        const outerMoon = Math.hypot(x - 15.5, y - 16) <= 8.2;
        const innerCut = Math.hypot(x - 19.2, y - 14.5) <= 6.8;
        if (outerMoon && !innerCut) {
          r = 236;
          g = 253;
          b = 245;
          a = 255;
        }
      }

      const offset = 1 + x * 4;
      row[offset] = r;
      row[offset + 1] = g;
      row[offset + 2] = b;
      row[offset + 3] = a;
    }

    rawRows.push(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit renk derinliği
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressedData = zlib.deflateSync(Buffer.concat(rawRows));
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const pngBuffer = Buffer.concat([
    signature,
    createPngChunk('IHDR', ihdr),
    createPngChunk('IDAT', compressedData),
    createPngChunk('IEND', Buffer.alloc(0)),
  ]);

  const image = nativeImage.createFromBuffer(pngBuffer);
  if (image.isEmpty()) {
    throw new Error('Sistem tepsisi ikonu oluşturulamadı.');
  }
  return image;
}
