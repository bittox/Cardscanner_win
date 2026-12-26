// Validate the build before any release is published. Only ship installers and
// updater metadata, never unpacked applications or electron-builder logs.
const fs = require('node:fs');
const path = require('node:path');
const { version } = require('../package.json');
const platform = process.argv[2];
if (!['win', 'mac'].includes(platform)) throw new Error('Expected win or mac');
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== `v${version}`) {
  throw new Error(`Tag must equal v${version}`);
}
const prefix = `My-Dex-${version}-${platform === 'win' ? 'Windows-x64' : 'macOS-universal'}`;
const macSigned = process.env.MAC_SIGNED_RELEASES === 'true';
const manifest = platform === 'win' ? 'latest.yml' : macSigned ? 'latest-mac.yml' : null;
const required = platform === 'win'
  ? [`${prefix}.exe`, `${prefix}.exe.blockmap`, manifest]
  : [`${prefix}.dmg`, ...(macSigned ? [`${prefix}.zip`, manifest] : [])];
const list = fs.readdirSync('dist');
const missing = required.filter(file => !list.includes(file) || !fs.statSync(path.join('dist', file)).size);
if (missing.length) throw new Error('Missing build outputs: ' + missing.join(', '));
if (manifest) {
  const metadata = fs.readFileSync(path.join('dist', manifest), 'utf8');
  if (!metadata.split(/\r?\n/).some(line => line.trim() === `version: ${version}`) ||
      !metadata.includes(`${prefix}.${platform === 'win' ? 'exe' : 'zip'}`)) {
    throw new Error(`Unexpected version or package name in ${manifest}`);
  }
}
fs.rmSync('release-assets', { recursive: true, force: true });
fs.mkdirSync('release-assets');
for (const file of new Set([...required, ...list.filter(file => file.startsWith(prefix + '.') && file.endsWith('.blockmap'))])) {
  fs.copyFileSync(path.join('dist', file), path.join('release-assets', file));
}
console.log(`Validated ${platform} ${version}: ${fs.readdirSync('release-assets').join(', ')}`);
