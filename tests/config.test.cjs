const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const pkg = require('../package.json');
const lock = require('../package-lock.json');

test('Windows and macOS share a version, dependencies, app ID and update feed', () => {
  assert.equal(pkg.version, lock.version);
  assert.equal(pkg.version, lock.packages[''].version);
  assert.deepEqual(pkg.dependencies, lock.packages[''].dependencies);
  assert.equal(pkg.build.appId, 'io.github.bittox.cardscanner');
  assert.equal(pkg.build.publish.repo, 'Cardscanner_win');
  assert.equal(pkg.build.win.artifactName, 'My-Dex-${version}-Windows-${arch}.exe');
  assert.match(pkg.scripts['dist:mac'], /--universal/);
  assert.ok(pkg.build.mac.extendInfo.NSCameraUsageDescription);
});

test('ad-hoc builds do not advertise automatic macOS updates', () => {
  const env = { ...process.env, MAC_SIGNED_RELEASES: 'false' };
  const config = JSON.parse(execFileSync(process.execPath, ['-p', 'JSON.stringify(require("./build/mac.cjs"))'], { cwd: root, env }));
  assert.equal(config.mac.identity, '-');
  assert.equal(config.mac.notarize, false);
  assert.deepEqual(config.mac.target, ['dmg']);
  assert.match(fs.readFileSync(path.join(root, config.mac.entitlements), 'utf8'), /com.apple.security.cs.disable-library-validation/);
  assert.equal(config.extraMetadata.macAutoUpdate, false);
  assert.deepEqual(config.files, pkg.build.files);
});

test('signed builds fail closed when signing credentials are absent', () => {
  const env = { ...process.env, MAC_SIGNED_RELEASES: 'true', CSC_LINK: '', CSC_KEY_PASSWORD: '', APPLE_ID: '', APPLE_APP_SPECIFIC_PASSWORD: '', APPLE_TEAM_ID: '' };
  const result = spawnSync(process.execPath, ['-e', 'require("./build/mac.cjs")'], { cwd: root, env, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing macOS signing credentials/);
});

test('shared application files exist and JavaScript parses', () => {
  for (const file of ['index.html', 'style.css', 'cardmarket-expansions.json', 'pokedex.json', 'build/entitlements.mac.plist']) {
    assert.ok(fs.statSync(path.join(root, file)).size);
  }
  assert.equal(fs.readdirSync(path.join(root, 'type-icons')).filter(name => name.endsWith('.png')).length, 18);
  for (const file of ['main.cjs', 'preload.cjs', 'renderer.js', 'build/mac.cjs', 'scripts/stage-release.cjs', 'scripts/smoke-test.cjs']) {
    execFileSync(process.execPath, ['--check', file], { cwd: root });
  }
});

test('signed build configuration requires notarization and enables updates', () => {
  const env = { ...process.env, MAC_SIGNED_RELEASES: 'true', CSC_LINK: 'test', CSC_KEY_PASSWORD: 'test', APPLE_ID: 'test', APPLE_APP_SPECIFIC_PASSWORD: 'test', APPLE_TEAM_ID: 'test' };
  const config = JSON.parse(execFileSync(process.execPath, ['-p', 'JSON.stringify(require("./build/mac.cjs"))'], { cwd: root, env }));
  assert.equal(config.forceCodeSigning, true);
  assert.equal(config.mac.notarize, true);
  assert.deepEqual(config.mac.target, ['dmg', 'zip']);
  assert.doesNotMatch(fs.readFileSync(path.join(root, config.mac.entitlements), 'utf8'), /com.apple.security.cs.disable-library-validation/);
  assert.equal(config.extraMetadata.macAutoUpdate, true);
  assert.equal(config.mac.identity, undefined);
});

test('release staging accepts a DMG alone for ad-hoc builds and requires the signed ZIP and manifest otherwise', () => {
  const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'my-dex-release-'));
  const base = `My-Dex-${pkg.version}-macOS-universal`;
  const run = (signed) => spawnSync(process.execPath, [path.join(root, 'scripts/stage-release.cjs'), 'mac'], {
    cwd: temp, env: { ...process.env, GITHUB_REF_TYPE: 'branch', MAC_SIGNED_RELEASES: String(signed) }, encoding: 'utf8'
  });
  try {
    fs.mkdirSync(path.join(temp, 'dist'));
    fs.writeFileSync(path.join(temp, 'dist', base + '.dmg'), 'test');
    const unsigned = run(false);
    assert.equal(unsigned.status, 0, unsigned.stderr);
    assert.deepEqual(fs.readdirSync(path.join(temp, 'release-assets')), [base + '.dmg']);
    assert.notEqual(run(true).status, 0);
    fs.writeFileSync(path.join(temp, 'dist', base + '.zip'), 'test');
    fs.writeFileSync(path.join(temp, 'dist', 'latest-mac.yml'), `version: ${pkg.version}\npath: ${base}.zip\n`);
    const signed = run(true);
    assert.equal(signed.status, 0, signed.stderr);
    assert.deepEqual(fs.readdirSync(path.join(temp, 'release-assets')).sort(), [base + '.dmg', base + '.zip', 'latest-mac.yml'].sort());
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
});
