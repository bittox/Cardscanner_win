// Renderer side of the phone companion: the "Handy" view and the handlers for
// API requests. Shares the script scope of renderer.js.
let companionState;

const companionError = (status, message) => Object.assign(Error(message), { status });

function cardSummary(card, lang) {
  const localId = String(card.localId);
  const setId = card.id.endsWith('-' + localId) ? card.id.slice(0, -(localId.length + 1)) : card.id.split('-')[0];
  return {
    id: card.id,
    language: lang,
    name: card.name,
    localId,
    setName: card.set?.name ?? expansions.find(entry => entry.setId === setId)?.[lang] ?? setId.toUpperCase(),
    image: card.image ?? null
  };
}

const matchList = (cards, lang) => ({
  total: cards.length,
  matches: cards.slice(0, 30).map(card => cardSummary(card, lang))
});

function binderById(id) {
  const collection = collections.find(item => item.id === id);
  if (!collection) throw companionError(404, t('Dieser Binder existiert nicht mehr.', 'This binder no longer exists.'));
  return collection;
}

function cardPrices(card) {
  const cardmarket = card.pricing?.cardmarket;
  return [
    ...[['trend', cardmarket?.trend], ['trend-holo', cardmarket?.['trend-holo']]]
      .map(([label, amount]) => ({ source: 'Cardmarket', currency: 'EUR', label, amount })),
    ...tcgplayerMarketPrices(card)
      .map(([label, value]) => ({ source: 'TCGplayer', currency: 'USD', label, amount: value.marketPrice }))
  ].filter(price => Number.isFinite(price.amount) && price.amount > 0);
}

const holdings = (id, lang) => collections.flatMap(collection => {
  const entry = collection.cards.find(item => item.card.id === id && item.language === lang);
  return entry ? [{ binderId: collection.id, binderName: collection.name, quantity: entry.quantity }] : [];
});

async function companionScan({ language: lang, image }) {
  if (scanning) throw companionError(409, t('Ein Scan läuft bereits.', 'A scan is already running.'));
  scanning = true;
  $('capture').disabled = true;
  $('upload').disabled = true;
  let bitmap;
  try {
    try {
      bitmap = await createImageBitmap(new Blob([image], { type: 'image/jpeg' }));
    } catch {
      throw companionError(400, t('Das Foto konnte nicht geöffnet werden.', 'Could not open the photo.'));
    }
    const snapshot = await scanSnapshot(bitmap, 0, 0, bitmap.width, bitmap.height, revision);
    const evidence = await readCard(snapshot, lang);
    const cards = await findMatches(await window.cards.catalog(lang), '', evidence, undefined, lang);
    // Show the same results on the PC.
    revision++;
    openView('scanner');
    renderResults(cards, lang);
    return matchList(cards, lang);
  } finally {
    bitmap?.close();
    scanning = false;
    $('capture').disabled = !stream;
    $('upload').disabled = false;
  }
}

async function changeQuantity({ binderId, language: lang, cardId, delta }) {
  binderById(binderId);
  const matches = entry => entry.card.id === cardId && entry.language === lang;
  let fresh;
  if (delta > 0) {
    try {
      fresh = await window.cards.card(lang, cardId);
    } catch (error) {
      // Offline copies of a card that is already in the binder can still be counted.
      if (!binderById(binderId).cards.some(matches)) throw error;
    }
  }
  // Read the binder again: it may have changed while the card was loading.
  const entry = binderById(binderId).cards.find(matches);
  if (!entry && delta < 0) throw companionError(404, t('Diese Karte ist nicht in diesem Binder.', 'This card is not in this binder.'));
  const quantity = (entry?.quantity ?? 0) + delta;
  if (!Number.isSafeInteger(quantity)) throw companionError(400, t('Maximale Stückzahl erreicht.', 'Maximum quantity reached.'));
  updateCollection(binderId, entries => {
    if (!entry) return [...entries, { card: fresh, language: lang, quantity }];
    return entries.flatMap(item => {
      if (item !== entry) return [item];
      return quantity > 0 ? [{ ...item, card: fresh ?? item.card, quantity }] : [];
    });
  });
  return { quantity };
}

const companionActions = {
  // The phone takes over the look chosen on the PC.
  theme: () => ({ type: themeType, mode: document.documentElement.dataset.theme }),
  binders: () => ({
    defaultBinderId: defaultCollectionId,
    binders: collections.map(({ id, name, cards }) => ({
      id, name, cards: cards.reduce((sum, entry) => sum + entry.quantity, 0)
    }))
  }),
  binder: ({ binderId }) => {
    const { id, name, cards } = binderById(binderId);
    return {
      id,
      name,
      cards: cards.map(entry => ({
        ...cardSummary(entry.card, entry.language),
        quantity: entry.quantity,
        cardmarketEur: cardmarketValue(entry.card)
      }))
    };
  },
  card: async ({ language: lang, cardId }) => {
    const card = await window.cards.card(lang, cardId);
    return {
      ...cardSummary(card, lang),
      rarity: card.rarity ?? null,
      prices: cardPrices(card),
      owned: holdings(card.id, lang)
    };
  },
  search: async ({ language: lang, query }) =>
    matchList(await findMatches(await window.cards.catalog(lang), query, null, undefined, lang), lang),
  change: changeQuantity,
  scan: companionScan
};

window.cards.companion.onRequest(async ({ id, action, params }) => {
  let result;
  try {
    if (!Object.hasOwn(companionActions, action)) throw companionError(404, 'Unknown action.');
    result = { ok: true, value: await companionActions[action](params) };
  } catch (error) {
    result = { ok: false, status: error.status ?? 502, message: errorText(error) };
  }
  window.cards.companion.reply(id, result);
});

function drawQr({ size, data }) {
  const canvas = $('companion-qr');
  const scale = 6;
  const margin = 4;
  canvas.width = canvas.height = (size + margin * 2) * scale;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  data.forEach((dark, index) => {
    if (dark) context.fillRect((index % size + margin) * scale, (Math.floor(index / size) + margin) * scale, scale, scale);
  });
}

function renderCompanion() {
  if (!companionState) return;
  const { enabled, running, error, addresses, port, code, qr } = companionState;
  $('companion-enabled').checked = enabled;
  $('companion-pairing').hidden = !running || !addresses.length;
  $('companion-status').textContent = error
    ? t('Die Verbindung konnte nicht gestartet werden. ', 'Could not start the connection. ') + error
    : running && !addresses.length
      ? t('Keine Netzwerkadresse gefunden. Ist der PC mit dem WLAN oder LAN verbunden?', 'No network address found. Is the PC connected to Wi-Fi or LAN?')
      : running
        ? t('Bereit. Falls Windows nachfragt, erlaube den Zugriff für private Netzwerke.', 'Ready. If Windows asks, allow access for private networks.')
        : '';
  if (!running) return;
  $('companion-address').textContent = addresses.join(', ');
  $('companion-port').textContent = port;
  $('companion-code').textContent = code;
  drawQr(qr);
}

async function updateCompanion(request) {
  try {
    companionState = await request();
    renderCompanion();
  } catch (error) {
    $('companion-status').textContent = errorText(error);
  }
}

$('companion-tab').onclick = () => {
  openView('companion');
  updateCompanion(window.cards.companion.state);
};
$('companion-enabled').onchange = () =>
  updateCompanion(() => window.cards.companion.setEnabled($('companion-enabled').checked));
$('companion-reset').onclick = () => updateCompanion(window.cards.companion.reset);
$('ui-language').addEventListener('change', renderCompanion);
updateCompanion(window.cards.companion.ready);
