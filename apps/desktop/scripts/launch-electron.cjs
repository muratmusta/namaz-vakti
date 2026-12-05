/**
 * Electron masaüstü başlatıcı:
 * VS Code / Antigravity gibi Electron tabanlı IDE terminallerinden miras kalabilen
 * ELECTRON_RUN_AS_NODE değişkenini temizleyerek uygulamanın her terminalde
 * gerçek Electron masaüstü kipinde açılmasını garanti eder.
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const electronBinary = require('electron');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const appRoot = path.resolve(__dirname, '..');
const forwardedArgs = process.argv.slice(2).filter((arg) => arg !== '--');

const child = spawn(electronBinary, [appRoot, ...forwardedArgs], {
  stdio: 'inherit',
  env,
});

child.on('error', (error) => {
  console.error('Electron başlatılamadı:', error);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
