/**
 * Windows paketleme hazırlık betiği:
 * 1. 256x256 Windows .ico ikonunu üretir.
 * 2. apps/web/dist içeriğini app.asar paketine dahil edilmek üzere apps/desktop/web-dist altına kopyalar.
 * 3. Windows Geliştirici Modu kapalı makinelerde winCodeSign-2.6.0.7z içindeki gereksiz macOS
 *    sembolik bağlantılarının (darwin/*.dylib) kurulumu bozmasını önlemek için winCodeSign önbelleğini
 *    -xr!darwin parametresiyle önceden hazırlar.
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { createRequire } = require('node:module');
const { generateIcons } = require('./generate-icon.cjs');

const WIN_CODE_SIGN_VERSION = 'winCodeSign-2.6.0';
const WIN_CODE_SIGN_URL = `https://github.com/electron-userland/electron-builder-binaries/releases/download/${WIN_CODE_SIGN_VERSION}/${WIN_CODE_SIGN_VERSION}.7z`;

function copyWebDist() {
  const webDistDir = path.resolve(__dirname, '../../web/dist');
  const targetWebDistDir = path.resolve(__dirname, '../web-dist');

  if (!fs.existsSync(path.join(webDistDir, 'index.html'))) {
    throw new Error(
      `Web derleme çıktısı bulunamadı: ${webDistDir}. Önce 'pnpm build:web' çalıştırın.`,
    );
  }

  fs.rmSync(targetWebDistDir, { recursive: true, force: true });
  fs.cpSync(webDistDir, targetWebDistDir, { recursive: true });
  console.log(`Web arayüz çıktısı paket dizinine kopyalandı: ${targetWebDistDir}`);
}

/**
 * pnpm izolasyonu altında electron-builder bağımlılık zincirinden 7za.exe yolunu çözer.
 */
function resolve7zaPath() {
  const desktopRequire = createRequire(__filename);
  const candidates = [
    () => desktopRequire('7zip-bin').path7za,
    () => {
      const ebPath = desktopRequire.resolve('electron-builder');
      const ebReq = createRequire(ebPath);
      const buPath = ebReq.resolve('builder-util');
      const buReq = createRequire(buPath);
      return buReq('7zip-bin').path7za;
    },
    () => {
      const ebPath = desktopRequire.resolve('electron-builder');
      const ebReq = createRequire(ebPath);
      const aluPath = ebReq.resolve('app-builder-lib');
      const aluReq = createRequire(aluPath);
      const buPath = aluReq.resolve('builder-util');
      const buReq = createRequire(buPath);
      return buReq('7zip-bin').path7za;
    },
  ];

  for (const getter of candidates) {
    try {
      const p = getter();
      if (p && fs.existsSync(p)) {
        return p;
      }
    } catch {
      // Sıradaki çözümleme yolunu dene
    }
  }

  throw new Error('7zip-bin (7za.exe) ikilisi bulunamadı.');
}

async function ensureWindowsCodeSignCache() {
  if (process.platform !== 'win32') {
    return;
  }

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const cacheDir = path.join(
    localAppData,
    'electron-builder',
    'Cache',
    'winCodeSign',
    WIN_CODE_SIGN_VERSION,
  );
  const expectedRcedit = path.join(cacheDir, 'rcedit-x64.exe');

  if (fs.existsSync(expectedRcedit)) {
    console.log(`winCodeSign önbelleği zaten hazır: ${cacheDir}`);
    return;
  }

  console.log('winCodeSign önbelleği Windows symlink korumalı olarak hazırlanıyor...');
  const path7za = resolve7zaPath();
  const tempArchive = path.join(os.tmpdir(), `${WIN_CODE_SIGN_VERSION}-${Date.now()}.7z`);

  try {
    const response = await fetch(WIN_CODE_SIGN_URL, { redirect: 'follow' });
    if (!response.ok) {
      throw new Error(`winCodeSign indirilemedi (HTTP ${response.status}).`);
    }
    const arrayBuffer = await response.arrayBuffer();
    fs.writeFileSync(tempArchive, Buffer.from(arrayBuffer));

    fs.mkdirSync(cacheDir, { recursive: true });
    const extract = spawnSync(
      path7za,
      ['x', '-bd', '-y', '-xr!darwin', `-o${cacheDir}`, tempArchive],
      { stdio: 'inherit' },
    );

    if (extract.status !== 0) {
      throw new Error(`7za çıkarma işlemi başarısız oldu (çıkış kodu: ${extract.status}).`);
    }

    if (!fs.existsSync(expectedRcedit)) {
      throw new Error(`Beklenen rcedit-x64.exe dosyası bulunamadı: ${expectedRcedit}`);
    }
    console.log(`winCodeSign önbelleği başarıyla hazırlandı: ${cacheDir}`);
  } finally {
    if (fs.existsSync(tempArchive)) {
      fs.rmSync(tempArchive, { force: true });
    }
  }
}

async function main() {
  generateIcons();
  copyWebDist();
  await ensureWindowsCodeSignCache();
}

main().catch((error) => {
  console.error('Paketleme hazırlığı başarısız:', error);
  process.exit(1);
});
