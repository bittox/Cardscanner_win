// Run against the packaged application (not a browser mock). A temporary
// Chromium profile isolates the test from real binders and preferences.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { createServer } = require('node:net');
const { setTimeout: sleep } = require('node:timers/promises');
const { version } = require('../package.json');

async function getPort() {
  const server = createServer();
  await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok));
  const port = server.address().port;
  await new Promise(ok => server.close(ok));
  return port;
}

async function main() {
  const mac = process.platform === 'darwin';
  const win = process.platform === 'win32';
  assert.ok(mac || win, 'Run on a supported platform');
  const executable = resolve(mac ? 'dist/mac-universal/My Dex.app/Contents/MacOS/My Dex' : 'dist/win-unpacked/My Dex.exe');
  const profile = await mkdtemp(join(tmpdir(), 'my-dex-smoke-'));
  const port = await getPort();
  const child = spawn(executable, [`--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', '--smoke-test'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let spawnError, socket;
  let output = '';
  child.on('error', error => { spawnError = error; });
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => {
    output = (output + data.toString()).slice(-8000);
  });
  try {
    let target;
    for (let attempt = 0; attempt < 120; attempt++) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null) throw new Error(`App exited before startup: ${child.exitCode}`);
      try {
        const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) })).json();
        target = pages.find(page => page.type === 'page' && page.url.endsWith('/index.html'));
        if (target) break;
      } catch { /* Wait for the Chromium debug endpoint. */ }
      await sleep(500);
    }
    assert.ok(target, 'Packaged app did not load index.html');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => {
      socket.addEventListener('open', ok, { once: true });
      socket.addEventListener('error', () => no(new Error('DevTools connection failed')), { once: true });
    });
    let id = 0;
    async function evaluate(expression, timeout = 30000) {
      const requestId = ++id;
      return new Promise((ok, no) => {
        const timer = setTimeout(() => { cleanup(); no(new Error('Smoke test evaluation timed out')); }, timeout);
        function cleanup() { clearTimeout(timer); socket.removeEventListener('message', receive); }
        function receive(event) {
          const response = JSON.parse(event.data);
          if (response.id !== requestId) return;
          cleanup();
          if (response.error || response.result?.exceptionDetails) {
            no(new Error(JSON.stringify(response.error || response.result.exceptionDetails)));
          } else ok(response.result.result.value);
        }
        socket.addEventListener('message', receive);
        socket.send(JSON.stringify({ id: requestId, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
      });
    }
    const result = await evaluate(`(async () => {
      const $ = id => document.getElementById(id);
      const check = (ok, label) => { if (!ok) throw new Error(label); };
      const wait = async (test, label) => {
        for (let i=0;i<100;i++) { if (test()) return; await new Promise(r=>setTimeout(r,100)); }
        throw new Error(label);
      };
      await wait(() => window.cards && !$('app-version').hidden, 'Version label did not load');
      check(await window.cards.appVersion() === ${JSON.stringify(version)}, 'Wrong app version');
      check(window.cards.platform === ${JSON.stringify(process.platform)}, 'Wrong platform bridge');
      check(typeof window.cards.requestCameraAccess === 'function', 'Camera permission bridge missing');
      check(!$('scanner').hidden && !$('camera').disabled, 'Scanner unavailable');
      check((await window.cards.expansions()).length > 100, 'Expansions IPC failed');
      check((await window.cards.pokedex()).length >= 1000, 'Pokédex IPC failed');
      $('binder-tab').click();
      check(!$('binder').hidden, 'Binder does not open');
      const name = 'CI Smoke ' + Date.now();
      $('collection-name').value = name;
      $('new-collection').requestSubmit();
      check([...$('collection-filter').options].some(o => o.text === name), 'Binder creation failed');
      $('pokedex-query').value='001';
      $('pokedex-tab').click();
      await wait(() => $('pokedex-list').children.length > 0, 'Pokédex rendering failed');
      $('themes-tab').click();
      check(!$('themes').hidden && $('theme-list').children.length >= 18, 'Themes not available');
      $('scan-tab').click();
      check(!$('scanner').hidden, 'Scanner navigation failed');
      return 'UI, preload IPC, version, binder creation, Pokédex and themes OK';
    })()`);
    console.log(result);
    // Exercise the real packaged Tesseract worker with controlled text, rather
    // than requiring a physical webcam or a copyrighted card photo in CI.
    const ocr = await evaluate(`(async () => {
      const canvas = document.createElement('canvas'); canvas.width=680; canvas.height=150;
      const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,680,150);
      ctx.fillStyle='#000'; ctx.font='bold 62px Arial'; ctx.fillText('PIKACHU 025',25,100);
      const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
      const bytes=new Uint8Array(await blob.arrayBuffer());
      return await window.cards.recognize(Array(6).fill(bytes),'en');
    })()`, 120000);
    assert.match(JSON.stringify(ocr), /PIKACHU/i, 'Packaged OCR did not recognise the test image');
    console.log('Packaged Tesseract OCR OK');
  } catch (error) {
    console.error(output);
    throw error;
  } finally {
    socket?.close();
    if (child.exitCode === null) child.kill();
    await sleep(1000);
    await rm(profile, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
