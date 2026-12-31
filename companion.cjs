// Local network API for the My Dex companion app (see companion-api.md).
// Plain Node: the Electron-specific part is the `dispatch` callback.
const http = require('node:http');
const os = require('node:os');
const { createHash, randomInt, timingSafeEqual } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');

const DEFAULT_PORT = 47800;
const MAX_PHOTO = 8_000_000;
const MAX_JSON = 4_000;
const MAX_FAILURES = 10;
const BLOCK_MS = 60_000;
// Without lookalike characters, so the code can be typed by hand.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{12}$`);

const newCode = () => Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

const fail = (status, message) => Object.assign(Error(message), { status });

const isLocalAddress = address =>
  /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)/.test(
    String(address).replace(/^::ffff:/, ''));

function localAddresses(interfaces = os.networkInterfaces()) {
  const rank = ({ name, address }) =>
    (/virtual|vethernet|vmware|vbox|wsl|docker|hyper-v/i.test(name) ? 10 : 0) +
    (address.startsWith('192.168.') ? 0 : address.startsWith('10.') ? 1 : 2);
  return Object.entries(interfaces)
    .flatMap(([name, entries]) => entries.map(entry => ({ ...entry, name })))
    .filter(entry => (entry.family === 'IPv4' || entry.family === 4) && !entry.internal &&
      isLocalAddress(entry.address) && !entry.address.startsWith('169.254.'))
    .sort((a, b) => rank(a) - rank(b))
    .map(entry => entry.address);
}

function readBody(request, limit) {
  return new Promise((resolve, reject) => {
    if (Number(request.headers['content-length']) > limit) {
      request.resume();
      reject(fail(413, 'Die Anfrage ist zu groß.'));
      return;
    }
    const chunks = [];
    let size = 0;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        chunks.length = 0;
        reject(fail(413, 'Die Anfrage ist zu groß.'));
      } else chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function language(value) {
  if (value !== 'de' && value !== 'en') throw fail(400, 'Ungültige Kartensprache.');
  return value;
}

function cardId(value) {
  if (typeof value !== 'string' || !value || value.length > 100 || /[/\\\x00-\x1f]/.test(value)) {
    throw fail(400, 'Ungültige Karten-ID.');
  }
  return value;
}

const routes = [
  ['GET', /^\/api\/v1\/theme$/, 'theme', () => ({})],
  ['GET', /^\/api\/v1\/binders$/, 'binders', () => ({})],
  ['GET', /^\/api\/v1\/binders\/([^/]{1,64})$/, 'binder', ([binderId]) => ({ binderId })],
  ['POST', /^\/api\/v1\/binders\/([^/]{1,64})\/cards$/, 'change', async ([binderId], url, request) => {
    let body;
    try {
      body = JSON.parse(String(await readBody(request, MAX_JSON)));
    } catch (error) {
      throw error.status ? error : fail(400, 'Ungültiges JSON.');
    }
    if (body?.delta !== 1 && body?.delta !== -1) throw fail(400, 'delta muss 1 oder -1 sein.');
    return { binderId, language: language(body.language), cardId: cardId(body.cardId), delta: body.delta };
  }],
  ['GET', /^\/api\/v1\/cards\/([^/]+)\/([^/]+)$/, 'card', ([lang, id]) =>
    ({ language: language(lang), cardId: cardId(id) })],
  ['GET', /^\/api\/v1\/search$/, 'search', (_, url) => {
    const query = url.searchParams.get('q')?.trim() ?? '';
    if (!query || query.length > 100) throw fail(400, 'Ungültiger Suchbegriff.');
    return { language: language(url.searchParams.get('language')), query };
  }],
  ['POST', /^\/api\/v1\/scan$/, 'scan', async (_, url, request) => {
    const lang = language(url.searchParams.get('language'));
    const image = await readBody(request, MAX_PHOTO);
    if (image[0] !== 0xff || image[1] !== 0xd8) throw fail(400, 'Erwartet wird ein JPEG-Foto.');
    return { language: lang, image: new Uint8Array(image) };
  }]
];

function createCompanion({ file, version, dispatch, addresses = localAddresses }) {
  let settings = { enabled: false, port: DEFAULT_PORT, code: newCode() };
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof saved.enabled === 'boolean') settings.enabled = saved.enabled;
    if (Number.isInteger(saved.port) && saved.port >= 0 && saved.port < 65536) settings.port = saved.port;
    if (CODE_PATTERN.test(saved.code)) settings.code = saved.code;
  } catch {
    // First start, or an unreadable file: stay disabled with a fresh code.
  }

  let server;
  let lastError = null;
  let queue = Promise.resolve();
  const failures = new Map();

  const persist = () => writeFileSync(file, JSON.stringify(settings), 'utf8');
  const digest = value => createHash('sha256').update(value).digest();

  function authorize(request) {
    const address = request.socket.remoteAddress;
    const record = failures.get(address);
    if (record?.blockedUntil > Date.now()) throw fail(429, 'Zu viele Fehlversuche. Bitte kurz warten.');
    const given = /^Bearer ([A-Za-z0-9-]{1,40})$/.exec(request.headers.authorization ?? '')?.[1]
      .replaceAll('-', '').toUpperCase() ?? '';
    if (timingSafeEqual(digest(given), digest(settings.code))) {
      failures.delete(address);
      return;
    }
    const count = (record?.count ?? 0) + 1;
    failures.set(address, count >= MAX_FAILURES
      ? { count: 0, blockedUntil: Date.now() + BLOCK_MS }
      : { count });
    throw fail(401, 'Der Kopplungscode ist ungültig.');
  }

  async function answer(request) {
    if (!isLocalAddress(request.socket.remoteAddress)) throw fail(403, 'Nur im lokalen Netzwerk.');
    authorize(request);
    const url = new URL(request.url, 'http://companion');
    if (request.method === 'GET' && url.pathname === '/api/v1/status') {
      return { app: 'My Dex', version, api: 1 };
    }
    for (const [method, pattern, action, params] of routes) {
      const match = request.method === method && pattern.exec(url.pathname);
      if (!match) continue;
      let parts;
      try {
        parts = match.slice(1).map(decodeURIComponent);
      } catch {
        throw fail(400, 'Ungültige Adresse.');
      }
      return dispatch(action, await params(parts, url, request));
    }
    throw fail(404, 'Unbekannter Endpunkt.');
  }

  async function onRequest(request, response) {
    let status = 200;
    let body;
    try {
      body = await answer(request);
    } catch (error) {
      status = Number.isInteger(error.status) ? error.status : 500;
      body = { error: error.message };
    }
    // Drain whatever was not read, so the client receives the answer instead of a reset.
    request.resume();
    const data = Buffer.from(JSON.stringify(body));
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': data.length,
      'Cache-Control': 'no-store'
    });
    response.end(data);
  }

  function listen() {
    return new Promise(resolve => {
      const next = http.createServer(onRequest);
      next.once('error', error => {
        lastError = error.code === 'EADDRINUSE'
          ? `Port ${settings.port} ist bereits belegt.`
          : error.message;
        resolve();
      });
      next.listen(settings.port, '0.0.0.0', () => {
        server = next;
        lastError = null;
        resolve();
      });
    });
  }

  function close() {
    return new Promise(resolve => {
      if (!server) return resolve();
      const closing = server;
      server = undefined;
      closing.close(() => resolve());
      closing.closeAllConnections();
    });
  }

  // Serialize start and stop so quick toggling cannot leave a second server behind.
  const sequence = action => (queue = queue.then(action, action));

  const state = () => {
    const port = server?.address().port ?? settings.port;
    const hosts = addresses();
    const query = new URLSearchParams({ v: '1', port: String(port), code: settings.code });
    for (const host of hosts) query.append('host', host);
    return {
      enabled: settings.enabled,
      running: !!server,
      port,
      code: settings.code.match(/.{4}/g).join('-'),
      addresses: hosts,
      uri: 'mydex://pair?' + query,
      error: lastError
    };
  };

  return {
    state,
    start: () => sequence(async () => {
      if (settings.enabled && !server) await listen();
    }),
    setEnabled: enabled => sequence(async () => {
      settings.enabled = !!enabled;
      persist();
      lastError = null;
      if (!settings.enabled) await close();
      else if (!server) await listen();
    }).then(state),
    reset: () => sequence(async () => {
      settings.code = newCode();
      persist();
      failures.clear();
    }).then(state),
    stop: () => sequence(close)
  };
}

module.exports = { createCompanion, localAddresses, isLocalAddress, DEFAULT_PORT };
