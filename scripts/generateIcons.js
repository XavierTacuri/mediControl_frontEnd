// Genera los íconos PNG de la PWA (identidad visual propia: fondo azul
// MediControl #2563EB con una cruz médica blanca) sin depender de canvas
// ni de ningún recurso de terceros — solo Node `zlib` para construir el
// PNG a mano (firma + IHDR + IDAT + IEND). Se ejecuta una sola vez con
// `node scripts/generateIcons.js`; los PNG resultantes se versionan en
// `public/icons/` como cualquier otro recurso estático del proyecto.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BG = [0x25, 0x63, 0xeb]; // #2563EB
const CROSS = [0xff, 0xff, 0xff]; // blanco

function crc32(buf) {
  return zlib.crc32(buf);
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// Dibuja un fondo sólido + una cruz médica centrada. `armRatio` controla
// el grosor de la cruz y `spanRatio` su longitud, ambos relativos al
// tamaño del icono — así la misma función sirve para el icono normal y
// para el maskable (que necesita más margen: el sistema operativo puede
// recortar el icono con formas distintas y solo garantiza visible el
// círculo central del 80%, ver https://web.dev/articles/maskable-icon).
function renderCross(size, { armRatio, spanRatio }) {
  const pixels = Buffer.alloc(size * size * 4);
  const half = size / 2;
  const armHalf = (size * armRatio) / 2;
  const spanHalf = (size * spanRatio) / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - half;
      const dy = y - half;
      const inVerticalBar = Math.abs(dx) <= armHalf && Math.abs(dy) <= spanHalf;
      const inHorizontalBar = Math.abs(dy) <= armHalf && Math.abs(dx) <= spanHalf;
      const color = inVerticalBar || inHorizontalBar ? CROSS : BG;
      const offset = (y * size + x) * 4;
      pixels[offset] = color[0];
      pixels[offset + 1] = color[1];
      pixels[offset + 2] = color[2];
      pixels[offset + 3] = 0xff; // siempre opaco: un maskable nunca debe tener transparencia
    }
  }
  return pixels;
}

function encodePng(size, pixels) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // color type: RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  // Cada scanline lleva 1 byte de filtro (0 = ninguno) antes de sus
  // píxeles — así lo exige el formato PNG, incluso sin filtrar de verdad.
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idatData = zlib.deflateSync(raw);

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdrData),
    chunk('IDAT', idatData),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function writeIcon(filePath, size, options) {
  const pixels = renderCross(size, options);
  const png = encodePng(size, pixels);
  fs.writeFileSync(filePath, png);
  console.log(`Generado ${filePath} (${size}x${size}, ${png.length} bytes)`);
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

// Icono "any": la cruz puede llegar casi hasta el borde.
writeIcon(path.join(outDir, 'icon-192.png'), 192, { armRatio: 0.22, spanRatio: 0.62 });
writeIcon(path.join(outDir, 'icon-512.png'), 512, { armRatio: 0.22, spanRatio: 0.62 });
// Icono "maskable": margen generoso para quedar dentro del círculo
// seguro del 80% sin importar la forma de recorte del sistema.
writeIcon(path.join(outDir, 'maskable-512.png'), 512, { armRatio: 0.16, spanRatio: 0.46 });
