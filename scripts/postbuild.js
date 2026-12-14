const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const backendDir = path.join(__dirname, '..', 'backend');
const autoloadPath = path.join(backendDir, 'vendor', 'autoload.php');

if (fs.existsSync(autoloadPath)) {
  console.log('backend/vendor already present.');
  process.exit(0);
}

console.log('backend/vendor missing; attempting composer install...');
const result = spawnSync(
  'composer',
  ['install', '--no-dev', '--optimize-autoloader', '--no-interaction'],
  { cwd: backendDir, stdio: 'inherit', shell: process.platform === 'win32' }
);

if (result.error) {
  console.warn(
    `Skipping composer install (${result.error.message}). Install backend/vendor manually if running PHP in this container.`
  );
  process.exit(0);
}

if (result.status !== 0) {
  console.warn(`composer install exited with code ${result.status}.`);
}
