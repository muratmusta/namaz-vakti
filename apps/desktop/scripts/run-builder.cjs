/**
 * electron-builder CLI çalıştırıcısı:
 * IDE terminallerinden miras kalabilen ELECTRON_RUN_AS_NODE değişkenini temizler ve
 * sertifikasız yerel paketlemede CSC_IDENTITY_AUTO_DISCOVERY=false ile temiz NSIS derlemesi yapar.
 */
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';

const cliEntry = require.resolve('electron-builder/out/cli/cli.js');
const appDir = path.resolve(__dirname, '..');

const result = spawnSync(process.execPath, [cliEntry, '--win', 'nsis', '--x64'], {
  cwd: appDir,
  stdio: 'inherit',
  env,
});

if (result.error) {
  console.error('electron-builder çalıştırılamadı:', result.error);
  process.exit(1);
}

process.exit(result.status ?? 0);
