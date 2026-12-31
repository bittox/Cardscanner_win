const $ = id => document.getElementById(id);
let uiLanguage = localStorage.getItem('kartenarchiv.ui-language') === 'de' ? 'de' : 'en';
const t = (de, en) => uiLanguage === 'de' ? de : en;
function initializeLanguage() {
  const selector = $('ui-language');
  selector.value = uiLanguage;
  document.documentElement.lang = uiLanguage;
  const labels = {
    "DEINE SAMMLUNG": "YOUR COLLECTION",
    "Ansichten": "Views",
    "Sammlungen": "Binders",
    "Pokémon Sammelkarten": "Pokémon trading cards",
    "Oberflächensprache": "Interface language",
    "Dunkelmodus": "Dark mode",
    "Wähle einen Pokémon-Typ und eine Vorschau für den Hell- oder Dunkelmodus.": "Choose a Pokémon type and select its light or dark preview.",
    "Karte scannen": "Scan a card",
    "Erkenne eine Karte, vergleiche Marktpreise und lege sie in deinen Binder.": "Identify a card, compare market prices, and add it to your binder.",
    "Kamera": "Camera",
    "Kartensprache": "Card language",
    "Deutsch": "German",
    "Englisch": "English",
    "Erweiterung auf Cardmarket": "Cardmarket expansion",
    "Alle Erweiterungen": "All expansions",
    "Kamera starten oder ein Kartenfoto öffnen": "Start the camera or open a card photo",
    "Kamera starten": "Start camera",
    "Scannen": "Scan",
    "Foto öffnen": "Open photo",
    "Kameraquelle": "Camera source",
    "Kartenabgleich": "Card matching",
    "Kartenname oder Kartennummer": "Card name or number",
    "Name oder Nr., z. B. Pikachu 025": "Name or number, e.g. Pikachu 025",
    "Suchen": "Search",
    "Halte die Karte innerhalb des Rahmens oder suche im Katalog.": "Hold the card inside the frame or search the catalog.",
    "Durchsuche deine lokal gespeicherten Sammlungen.": "Search your locally saved collections.",
    "Sammlung filtern": "Filter by binder",
    "Name, Set oder Nummer": "Name, set, or number",
    "Binder durchsuchen": "Search binders",
    "Karten sortieren": "Sort cards",
    "Standardreihenfolge": "Default order",
    "Nach Pokédex-Nummer": "By Pokédex number",
    "Wert aufsteigend": "Value: low to high",
    "Wert absteigend": "Value: high to low",
    "Preise aktualisieren": "Refresh prices",
    "Binderstatistik": "Binder statistics",
    "Karten": "Cards",
    "Duplikate": "Duplicates",
    "Pokémon-Name oder Pokédex-Nummer": "Pokémon name or Pokédex number",
    "Pokédex durchsuchen": "Search Pokédex",
    "In Kollektion": "In collection",
    "Sprites von PokémonDB": "Sprites from PokémonDB",
    "Schließen": "Close",
    "Zu diesem Pokémon gibt es keine Karten in deinen Bindern.": "There are no cards for this Pokémon in your binders.",
    "Name der Sammlung": "Binder name",
    "Name der neuen Sammlung": "Name of the new binder",
    "Sammlung anlegen": "Create binder",
    "Binderverwaltung": "Manage binders",
    "Binder zur Verwaltung": "Binder to manage",
    "Als Standard setzen": "Set as default",
    "XML exportieren": "Export XML",
    "XML importieren": "Import XML",
    "Binder löschen": "Delete binder",
    "Karte verschieben": "Move card",
    "Zielbinder": "Destination binder",
    "Verschieben": "Move",
    "Abbrechen": "Cancel",
    "Handy": "Phone",
    "Nutze die My-Dex-App auf deinem Android-Handy als Kamera. Handy und PC müssen im selben Netzwerk sein.": "Use the My Dex app on your Android phone as the camera. Phone and PC must be on the same network.",
    "Verbindung im lokalen Netzwerk erlauben": "Allow connections from the local network",
    "Scanne diesen QR-Code in der Handy-App oder gib die Daten dort von Hand ein.": "Scan this QR code in the phone app or type the details there.",
    "Adresse": "Address",
    "Kopplungscode": "Pairing code",
    "Neuen Code erzeugen": "Create a new code",
    "QR-Code zum Koppeln": "Pairing QR code",
    "Die Verbindung ist unverschlüsselt. Erlaube sie nur in Netzwerken, denen du vertraust.": "The connection is not encrypted. Only allow it on networks you trust."
};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const bindings = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const label = node.textContent.trim();
    if (Object.hasOwn(labels, label) && !node.parentElement.closest('#ui-language')) {
      const original = node.textContent;
      bindings.push(() => {
        node.textContent = t(original, original.replace(label, labels[label]));
      });
    }
  }
  for (const node of document.querySelectorAll('[placeholder], [aria-label]')) {
    for (const attr of ['placeholder', 'aria-label']) {
      const label = node.getAttribute(attr);
      if (Object.hasOwn(labels, label)) bindings.push(() => node.setAttribute(attr, t(label, labels[label])));
    }
  }
  bindings.forEach(update => update());
  selector.onchange = () => {
    localStorage.setItem('kartenarchiv.ui-language', selector.value);
    uiLanguage = selector.value;
    document.documentElement.lang = uiLanguage;
    bindings.forEach(update => update());
    $('camera').textContent = stream ? t('Kamera stoppen', 'Stop camera') : t('Kamera starten', 'Start camera');
    $('manage-status').textContent = '';
    renderExpansions();
    renderBinder();
    if (!$('pokedex').hidden) renderPokedex();
    updateTheme();
    updateSearchFilter();
  };
}
initializeLanguage();
window.cards.appVersion().then(version => {
  const label = $('app-version');
  label.textContent = `v${version}`;
  label.hidden = false;
}).catch(error => console.error('App version:', error.message));

const language = () => $('language').value;
const normalize = text => String(text ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const number = text => normalize(text).replace(/\b([a-z]*)0+(?=\d)/g, '$1');
function errorText(error) {
  const message = error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
  const labels = {
    'Der XML-Export ist ungültig oder zu groß.': 'The XML export is invalid or too large.',
    'Die XML-Datei ist größer als 10 MB.': 'The XML file exceeds 10 MB.',
    'Ungültiges Bild.': 'Invalid image.',
    'Ungültige Kartensprache.': 'Invalid card language.',
    'Ein Scan läuft bereits.': 'A scan is already running.',
    'Ungültige Anfrage.': 'Invalid request.'
  };
  return t(message, labels[message] ?? message.replace('TCGdex meldet HTTP', 'TCGdex returned HTTP'));
}

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

const key = 'kartenarchiv.v1';
const stored = JSON.parse(localStorage.getItem(key) ?? '[{"id":"default","name":"Meine Sammlung","cards":[]}]');
let collections = Array.isArray(stored) ? stored : stored.collections;
if (!localStorage.getItem(key)) collections[0].name = t('Meine Sammlung', 'My Binder');
$('language').value = localStorage.getItem('kartenarchiv.card-language') === 'en' ? 'en' : 'de';
let defaultCollectionId = (Array.isArray(stored) ? null : stored.defaultCollectionId) ??
  collections[0]?.id ?? null;
let stream;
let revision = 0;
let scanning = false;
let activeResult = -1;
let expansions = [];

function renderExpansions() {
  const select = $('expansion');
  const previous = select.value;
  const lang = language();
  const supported = element('optgroup');
  const unavailable = element('optgroup');
  supported.label = t("Für den Kartenabgleich verfügbar", "Available for card matching");
  unavailable.label = t("Ohne Kartenabgleich in dieser Sprache", "Unavailable for card matching in this language");
  unavailable.disabled = true;
  const sorted = [...expansions].sort((a, b) =>
    (a[lang] ?? a.name).localeCompare(b[lang] ?? b.name, lang));
  for (const entry of sorted) {
    const option = new Option(entry[lang] ?? entry.name, entry.id);
    (entry[lang] ? supported : unavailable).append(option);
  }
  select.replaceChildren(new Option(t("Alle Erweiterungen", "All expansions"), ''), supported, unavailable);
  if (expansions.some(entry => entry.id === previous && entry[lang])) select.value = previous;
}

window.cards.expansions().then(rows => {
  expansions = rows;
  renderExpansions();
}).catch(() => {
  $('status').textContent = t("Die Cardmarket-Erweiterungsliste konnte nicht geladen werden.", "Could not load the Cardmarket expansion list.");
});

function save(next, preferred = defaultCollectionId) {
  const defaultId = next.some(collection => collection.id === preferred) ? preferred : next[0]?.id ?? null;
  localStorage.setItem(key, JSON.stringify({ collections: next, defaultCollectionId: defaultId }));
  collections = next;
  defaultCollectionId = defaultId;
  renderBinder();
  if (!$('pokedex').hidden) renderPokedex();
  document.querySelectorAll('.ownership').forEach(updateOwnership);
}

function updateOwnership(badge) {
  const { cardId, cardLanguage } = badge.dataset;
  const holdings = collections.flatMap(collection => {
    const entry = collection.cards.find(item => item.card.id === cardId && item.language === cardLanguage);
    return entry ? [collection.name + ' ×' + entry.quantity] : [];
  });
  badge.hidden = holdings.length === 0;
  badge.textContent = holdings.length
    ? t('Im Binder: ', 'In binder: ') + holdings.join(' · ')
    : '';
}

function ownershipBadge(card, lang) {
  const badge = element('small', '', 'ownership');
  badge.dataset.cardId = card.id;
  badge.dataset.cardLanguage = lang;
  updateOwnership(badge);
  return badge;
}

function image(card, resolution = 'low') {
  const picture = element('img');
  picture.alt = card.name;
  picture.loading = 'lazy';
  if (card.image) {
    if (resolution === 'high') {
      picture.addEventListener('error', () => { picture.src = card.image + '/low.webp'; }, { once: true });
    }
    picture.src = card.image + '/' + resolution + '.webp';
  }
  return picture;
}

function updateCollection(id, transform) {
  save(collections.map(collection => collection.id === id
    ? { ...collection, cards: transform(collection.cards) }
    : collection));
}

function collectionOptions(select, all = false) {
  const selected = select.value;
  select.replaceChildren(...(all ? [new Option(t("Alle Sammlungen", "All binders"), '')] : []),
    ...collections.map(collection => new Option(collection.name, collection.id)));
  if ([...select.options].some(option => option.value === selected)) select.value = selected;
}

function renderBinderNavigation() {
  const list = $('binder-nav');
  const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.binderId : null;
  const selected = $('collection-filter').value;
  const overview = !$('binder').hidden;
  $('binder-tab').setAttribute('aria-current', overview && !selected ? 'page' : 'false');
  list.hidden = collections.length === 0;
  list.replaceChildren(...collections.map(collection => {
    const item = element('li');
    const button = element('button', collection.name);
    button.type = 'button';
    button.dataset.binderId = collection.id;
    if (overview && selected === collection.id) button.setAttribute('aria-current', 'page');
    if (collection.id === defaultCollectionId) {
      button.classList.add('default-binder');
      const label = t('Standardbinder', 'Default binder');
      button.title = label;
      button.setAttribute('aria-label', collection.name + ' · ' + label);
    }
    button.onclick = () => openBinder(collection.id);
    item.append(button);
    return item;
  }));
  if (focusedId) {
    const button = [...list.querySelectorAll('button')].find(item => item.dataset.binderId === focusedId);
    (button ?? $('binder-tab')).focus();
  }
}

let refreshingBinderPrices = false;

function cardmarketValue(card) {
  const prices = card.pricing?.cardmarket;
  return [prices?.trend, prices?.['trend-holo']].find(amount => Number.isFinite(amount) && amount > 0) ?? null;
}

function tcgplayerMarketPrices(card) {
  return Object.entries(card.pricing?.tcgplayer ?? {})
    .filter(([, value]) => Number.isFinite(value?.marketPrice) && value.marketPrice > 0);
}

const cardKey = ({ language, card }) => language + ':' + card.id;

function binderStatistics(scope) {
  const distinct = new Set();
  const cardmarket = { total: 0, priced: 0 };
  const tcgplayer = { total: 0, priced: 0 };
  let cards = 0;
  for (const collection of scope) {
    for (const entry of collection.cards) {
      cards += entry.quantity;
      distinct.add(cardKey(entry));
      const eur = cardmarketValue(entry.card);
      if (eur !== null) {
        cardmarket.total += eur * entry.quantity;
        cardmarket.priced += entry.quantity;
      }
      const prices = tcgplayerMarketPrices(entry.card);
      const usd = prices.find(([type]) => type === 'normal') ?? prices[0];
      if (usd) {
        tcgplayer.total += usd[1].marketPrice * entry.quantity;
        tcgplayer.priced += entry.quantity;
      }
    }
  }
  return { cards, duplicates: cards - distinct.size, cardmarket, tcgplayer };
}

function renderBinderStatistics(scope, euroFormat) {
  const stats = binderStatistics(scope);
  const locale = t('de-DE', 'en-US');
  const count = new Intl.NumberFormat(locale);
  $('binder-stat-cards').textContent = count.format(stats.cards);
  $('binder-stat-duplicates').textContent = count.format(stats.duplicates);
  const dollarFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  for (const [market, format] of [['cardmarket', euroFormat], ['tcgplayer', dollarFormat]]) {
    const { total, priced } = stats[market];
    const panel = $('binder-stat-' + market);
    panel.textContent = stats.cards && !priced ? '—' : format.format(total);
    if (priced < stats.cards) {
      const covered = count.format(priced);
      const cards = count.format(stats.cards);
      panel.append(element('small', t(`${covered} von ${cards} mit Preis`, `${covered} of ${cards} priced`)));
    }
  }
}

function compareCardValues(a, b, direction) {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return direction * (a - b);
}

function renderBinder() {
  const filter = $('collection-filter');
  collectionOptions(filter, true);
  const selected = collections.find(collection => collection.id === filter.value);
  $('binder-title').textContent = selected?.name ?? t('Dein Binder', 'Your binders');
  renderBinderNavigation();
  renderManagement();
  const query = normalize($('binder-query').value);
  const grid = $('collection-cards');
  const tiles = [];
  let total = 0;
  let shownQuantity = 0;
  const canMove = collections.length > 1;
  const currency = new Intl.NumberFormat(t('de-DE', 'en-US'), { style: 'currency', currency: 'EUR' });
  renderBinderStatistics(selected ? [selected] : collections, currency);
  for (const collection of collections) {
    for (const entry of collection.cards) {
      total += entry.quantity;
      if (filter.value && filter.value !== collection.id) continue;
      const { card } = entry;
      if (!normalize([card.name, card.set?.name, card.localId, collection.name].join(' ')).includes(query)) continue;
      shownQuantity += entry.quantity;
      const tile = element('article', '', 'tile');
      const open = element('button', '', 'card-image');
      open.setAttribute('aria-label', t(card.name + ' ansehen und Preise aktualisieren', 'View ' + card.name + ' and refresh prices'));
      open.append(image(card));
      open.onclick = () => showCard(card, entry.language, true);
      const quantityControls = element('div', '', 'quantity-controls');
      const remove = element('button', '−');
      remove.setAttribute('aria-label', t('Ein Exemplar von ' + card.name + ' entfernen', 'Remove one copy of ' + card.name));
      const quantity = element('output', String(entry.quantity));
      quantity.setAttribute('aria-label', t('Anzahl im Binder', 'Quantity in binder'));
      const add = element('button', '+');
      add.setAttribute('aria-label', t('Ein Exemplar von ' + card.name + ' hinzufügen', 'Add one copy of ' + card.name));
      function changeQuantity(delta) {
        try {
          updateCollection(collection.id, entries => entries.flatMap(item => {
            if (item !== entry) return [item];
            const nextQuantity = item.quantity + delta;
            if (!Number.isSafeInteger(nextQuantity)) throw Error(t('Maximale Stückzahl erreicht.', 'Maximum quantity reached.'));
            return nextQuantity > 0 ? [{ ...item, quantity: nextQuantity }] : [];
          }));
          const replacement = [...grid.children].find(candidate => candidate.dataset.entry === tile.dataset.entry);
          if (replacement) replacement.querySelector(delta > 0 ? '.quantity-add' : '.quantity-remove').focus();
          else $('binder-query').focus();
        } catch (error) {
          $('binder-status').textContent = errorText(error);
        }
      }
      tile.dataset.entry = [collection.id, entry.language, card.id].join(':');
      remove.className = 'quantity-remove';
      add.className = 'quantity-add';
      remove.onclick = () => changeQuantity(-1);
      add.onclick = () => changeQuantity(1);
      quantityControls.append(remove, quantity, add);
      const move = element('button', t('Verschieben …', 'Move to …'), 'move-card');
      move.type = 'button';
      move.disabled = !canMove;
      move.setAttribute('aria-label', t(card.name + ' verschieben', 'Move ' + card.name));
      if (!canMove) move.title = t('Lege zuerst einen weiteren Binder an.', 'Create another binder first.');
      move.onclick = () => openMoveDialog(collection.id, entry, tile.dataset.entry);
      const name = element('strong', card.name);
      const dexIds = cardPokedexIds(card);
      const dexNumbers = dexIds.map(id => '#' + String(id).padStart(4, '0'));
      if (dexNumbers.length) name.append(' ', element('span', dexNumbers.join(', '), 'card-dex-number'));
      const value = cardmarketValue(card);
      const price = element('small', value === null
        ? t('Kein Marktpreis verfügbar', 'No market price available')
        : 'Cardmarket · ' + currency.format(value));
      tile.append(open, name, element('small', cardLabel(card)),
        element('small', collection.name), price, quantityControls, move);
      tiles.push({ tile, value, dexId: dexIds.reduce((lowest, id) => Math.min(lowest, id), Infinity) });
    }
  }
  const sort = $('binder-sort').value;
  if (sort === 'dex') tiles.sort((a, b) => a.dexId - b.dexId);
  if (sort === 'price-asc' || sort === 'price-desc') {
    const direction = sort === 'price-asc' ? 1 : -1;
    tiles.sort((a, b) => compareCardValues(a.value, b.value, direction));
  }
  $('refresh-binder-prices').disabled = refreshingBinderPrices ||
    (selected ? selected.cards.length === 0 : total === 0);
  grid.replaceChildren();
  for (const { tile } of tiles) grid.append(tile);
  const shown = tiles.length;
  $('summary').textContent = total + t(total === 1 ? ' Karte im Binder' : ' Karten im Binder', total === 1 ? ' card in binders' : ' cards in binders');
  const entryCount = shown + t(shown === 1 ? ' Eintrag' : ' Einträge', shown === 1 ? ' entry' : ' entries');
  const cardCount = shownQuantity + t(shownQuantity === 1 ? ' Karte' : ' Karten', shownQuantity === 1 ? ' card' : ' cards');
  $('binder-status').textContent = shown ? entryCount + ' · ' + cardCount
    : t("Keine Karten in dieser Ansicht.", "No cards in this view.");
}

async function refreshBinderPrices() {
  if (refreshingBinderPrices) return;
  const selectedId = $('collection-filter').value;
  const scope = collections.filter(collection => !selectedId || collection.id === selectedId);
  const binderIds = new Set(scope.map(collection => collection.id));
  const uniqueCards = new Map(scope.flatMap(({ cards }) => cards.map(entry => [cardKey(entry), entry])));
  const entries = [...uniqueCards.values()];
  if (!entries.length) return;

  const status = $('binder-price-status');
  const freshPrices = new Map();
  let failed = 0;
  refreshingBinderPrices = true;
  $('refresh-binder-prices').disabled = true;
  status.hidden = false;
  try {
    const batchSize = 4;
    for (let start = 0; start < entries.length; start += batchSize) {
      status.textContent = t(
        `Marktpreise werden geladen (${start}/${entries.length}) …`,
        `Loading market prices (${start}/${entries.length}) …`);
      await Promise.all(entries.slice(start, start + batchSize).map(async entry => {
        try {
          const card = await window.cards.card(entry.language, entry.card.id);
          freshPrices.set(cardKey(entry), card.pricing ?? null);
        } catch {
          failed++;
        }
      }));
    }

    if (freshPrices.size) {
      save(collections.map(collection => {
        if (!binderIds.has(collection.id)) return collection;
        const cards = collection.cards.map(entry => {
          const id = cardKey(entry);
          if (!freshPrices.has(id)) return entry;
          return { ...entry, card: { ...entry.card, pricing: freshPrices.get(id) } };
        });
        return { ...collection, cards };
      }));
    }
    const available = [...freshPrices.values()].filter(pricing => cardmarketValue({ pricing }) !== null).length;
    status.textContent = t(
      `Cardmarket-Preise verfügbar: ${available} von ${entries.length}.`,
      `Cardmarket prices available: ${available} of ${entries.length}.`);
    if (failed) status.textContent += t(
      ` Abrufe fehlgeschlagen: ${failed}. Gespeicherte Preise wurden beibehalten.`,
      ` Failed requests: ${failed}. Saved prices were kept.`);
  } catch (error) {
    status.textContent = t('Preise konnten nicht gespeichert werden. ', 'Could not save prices. ') + errorText(error);
  } finally {
    refreshingBinderPrices = false;
    const currentId = $('collection-filter').value;
    $('refresh-binder-prices').disabled = !collections.some(collection =>
      (!currentId || collection.id === currentId) && collection.cards.length);
  }
}

function moveCard(sourceId, targetId, entry) {
  const source = collections.find(collection => collection.id === sourceId);
  const target = collections.find(collection => collection.id === targetId);
  if (!source?.cards.includes(entry) || !target || source === target) {
    throw Error(t('Karte oder Zielbinder ist nicht mehr verfügbar.', 'The card or destination binder is no longer available.'));
  }
  const match = target.cards.find(item => item.card.id === entry.card.id && item.language === entry.language);
  const quantity = (match?.quantity ?? 0) + 1;
  if (!Number.isSafeInteger(quantity)) throw Error(t('Maximale Stückzahl erreicht.', 'Maximum quantity reached.'));

  const sourceCards = source.cards.flatMap(item => {
    if (item !== entry) return [item];
    return entry.quantity > 1 ? [{ ...entry, quantity: entry.quantity - 1 }] : [];
  });
  const targetCards = match
    ? target.cards.map(item => item === match ? { ...item, quantity } : item)
    : [...target.cards, { ...entry, quantity }];
  save(collections.map(collection => {
    if (collection === source) return { ...source, cards: sourceCards };
    if (collection === target) return { ...target, cards: targetCards };
    return collection;
  }));
}

function openMoveDialog(sourceId, entry, tileId) {
  const dialog = $('move-dialog');
  const select = $('move-target');
  const status = $('move-status');
  $('move-card-name').textContent = entry.card.name;
  select.replaceChildren(...collections.filter(collection => collection.id !== sourceId)
    .map(collection => new Option(collection.name, collection.id)));
  status.hidden = true;
  $('move-form').onsubmit = event => {
    event.preventDefault();
    try {
      moveCard(sourceId, select.value, entry);
      dialog.close();
      const tile = [...$('collection-cards').children].find(item => item.dataset.entry === tileId);
      (tile?.querySelector('.move-card') ?? $('binder-query')).focus();
    } catch (error) {
      status.textContent = errorText(error);
      status.hidden = false;
    }
  };
  dialog.showModal();
}

$('cancel-move').onclick = () => $('move-dialog').close();

function cardLabel(card) {
  return [card.set?.name ?? card.id.split('-')[0].toUpperCase(), '#' + card.localId].join(' · ');
}

function openView(view) {
  for (const [id, tab] of [['scanner', 'scan-tab'], ['binder'], ['pokedex', 'pokedex-tab'], ['companion', 'companion-tab'], ['themes', 'themes-tab']]) {
    $(id).hidden = view !== id;
    if (tab) $(tab).setAttribute('aria-current', view === id ? 'page' : 'false');
  }
  renderBinderNavigation();
  if (view !== 'scanner') {
    cameraRevision++;
    stopCamera();
  }
  else if ($('add-target')) {
    collectionOptions($('add-target'));
    if (!$('add-target').value && defaultCollectionId) $('add-target').value = defaultCollectionId;
    $('add-card').disabled = collections.length === 0;
  }
}

function openBinder(id) {
  $('collection-filter').value = id;
  openView('binder');
  renderBinder();
}

const pokedexName = name => normalize(name.replaceAll('♀', ' female').replaceAll('♂', ' male'));
const pokemonTypes = [
  null, ['Normal', 'Normal'], ['Kampf', 'Fighting'], ['Flug', 'Flying'],
  ['Gift', 'Poison'], ['Boden', 'Ground'], ['Gestein', 'Rock'], ['Käfer', 'Bug'],
  ['Geist', 'Ghost'], ['Stahl', 'Steel'], ['Feuer', 'Fire'], ['Wasser', 'Water'],
  ['Pflanze', 'Grass'], ['Elektro', 'Electric'], ['Psycho', 'Psychic'],
  ['Eis', 'Ice'], ['Drache', 'Dragon'], ['Unlicht', 'Dark'], ['Fee', 'Fairy']
];

function typeIcon(type) {
  const icon = element('img', '', 'type-icon');
  icon.alt = '';
  icon.width = 32;
  icon.height = 32;
  icon.src = `type-icons/${pokemonTypes[type][1].toLowerCase()}.png`;
  return icon;
}

let pokedex;
let pokedexNames;
let pokedexPattern;
let pokedexLoading = false;

function cardPokedexIds(card) {
  const ids = Array.isArray(card.dexId) ? card.dexId.filter(id => Number.isInteger(id) && id > 0) : [];
  if (!ids.length && pokedexPattern && (!card.category || normalize(card.category) === 'pokemon')) {
    for (const match of pokedexName(card.name).matchAll(pokedexPattern)) {
      ids.push(pokedexNames.get(match[0]));
    }
  }
  return [...new Set(ids)];
}

function indexPokedexCards() {
  const cardsByPokemon = new Map();
  for (const collection of collections) {
    for (const entry of collection.cards) {
      const { card, quantity } = entry;
      if (quantity <= 0) continue;
      for (const id of cardPokedexIds(card)) {
        if (!cardsByPokemon.has(id)) cardsByPokemon.set(id, []);
        cardsByPokemon.get(id).push({ entry, binderName: collection.name });
      }
    }
  }
  return cardsByPokemon;
}

function openPokedexCards(title, cards) {
  $('pokedex-card-title').textContent = title;
  $('pokedex-card-empty').hidden = cards.length > 0;
  $('pokedex-cards').replaceChildren(...cards.map(({ entry, binderName }) => {
    const tile = element('article', '', 'tile');
    if (entry.card.image) tile.append(image(entry.card));
    tile.append(
      element('strong', entry.card.name),
      element('small', cardLabel(entry.card)),
      element('small', binderName + ' · ×' + entry.quantity)
    );
    return tile;
  }));
  $('pokedex-dialog').showModal();
}

function renderPokedex() {
  const status = $('pokedex-status');
  if (!pokedex) {
    status.textContent = pokedexLoading
      ? t('Pokédex wird geladen …', 'Loading Pokédex…')
      : t('Der Pokédex konnte nicht geladen werden. Öffne die Ansicht erneut.', 'Could not load the Pokédex. Reopen this view to retry.');
    return;
  }
  const owned = indexPokedexCards();
  const onlyOwned = $('pokedex-owned').checked;
  const query = pokedexName($('pokedex-query').value);
  const tiles = document.createDocumentFragment();
  let matches = 0;
  for (const { id, de, en, types, sprite } of pokedex) {
    const dexNumber = String(id).padStart(4, '0');
    if (query && !dexNumber.includes(query) && !pokedexName(de).includes(query) && !pokedexName(en).includes(query)) continue;
    const collected = owned.has(id);
    if (onlyOwned && !collected) continue;
    matches++;
    const [primary, secondary = primary] = types;
    const item = element('li');
    const tile = element('button', '', 'pokedex-entry panel');
    tile.type = 'button';
    const name = t(de, en);
    tile.onclick = () => openPokedexCards('#' + dexNumber + ' · ' + name, owned.get(id) ?? []);
    tile.style.setProperty('--pokedex-primary', `var(--pokemon-type-${primary})`);
    tile.style.setProperty('--pokedex-secondary', `var(--pokemon-type-${secondary})`);
    tile.classList.toggle('missing', !collected);
    const typeLabels = element('span', '', 'pokedex-types');
    for (const type of types) {
      const label = element('span', '', 'pokedex-type');
      label.dataset.type = type;
      label.append(typeIcon(type), t(...pokemonTypes[type]));
      typeLabels.append(label);
    }
    const info = element('span', '', 'pokedex-entry-info');
    info.append(
      element('span', '#' + dexNumber, 'pokedex-number'),
      element('strong', name),
      typeLabels,
      element('small', collected ? t('In Sammlung', 'In collection') : t('Fehlt', 'Missing'))
    );
    const spriteImage = element('img', '', 'pokedex-sprite');
    spriteImage.alt = '';
    spriteImage.loading = 'lazy';
    spriteImage.decoding = 'async';
    spriteImage.width = 90;
    spriteImage.height = 84;
    spriteImage.addEventListener('error', () => { spriteImage.hidden = true; }, { once: true });
    spriteImage.src = 'https://img.pokemondb.net/sprites/scarlet-violet/icon/' + sprite + '.png';
    tile.append(info, spriteImage);
    item.append(tile);
    tiles.append(item);
  }
  $('pokedex-list').replaceChildren(tiles);
  const count = pokedex.filter(({ id }) => owned.has(id)).length;
  status.textContent = matches
    ? t(`${count} von ${pokedex.length} Pokémon in der Sammlung`, `${count} of ${pokedex.length} Pokémon in the collection`)
    : onlyOwned && !query
      ? t('Noch keine Pokémon in deiner Kollektion.', 'No Pokémon in your collection yet.')
      : t('Keine Pokémon gefunden.', 'No Pokémon found.');
}

async function openPokedex() {
  openView('pokedex');
  const loading = loadPokedex();
  renderPokedex();
  await loading;
}

async function loadPokedex() {
  if (pokedex || pokedexLoading) return;
  pokedexLoading = true;
  try {
    const species = await window.cards.pokedex();
    pokedexNames = new Map(species.flatMap(({ id, de, en }) => [[pokedexName(de), id], [pokedexName(en), id]]));
    const names = [...pokedexNames.keys()].sort((a, b) => b.length - a.length);
    pokedexPattern = new RegExp('\\b(?:' + names.join('|') + ')\\b', 'g');
    pokedex = species;
    if (!$('binder').hidden) renderBinder();
  } finally {
    pokedexLoading = false;
    if (!$('pokedex').hidden) renderPokedex();
  }
}

function pricePanel(card) {
  const prices = element('div', '', 'prices');
  const cm = card.pricing?.cardmarket;
  const tcg = card.pricing?.tcgplayer;
  const productId = (...values) => values.find(value => /^[1-9]\d{0,14}$/.test(String(value)));
  const variantsWithIds = Array.isArray(card.variants_detailed) ? card.variants_detailed : [];
  const tcgPrices = tcgplayerMarketPrices(card);
  const cmId = productId(cm?.idProduct, ...variantsWithIds.map(variant => variant?.thirdParty?.cardmarket));
  const tcgId = productId(...tcgPrices.map(([, value]) => value.productId), tcg?.productId,
    ...variantsWithIds.map(variant => variant?.thirdParty?.tcgplayer));
  const variants = {
    normal: t("Standard", "Regular"), holo: 'Holo', 'holofoil': 'Holo',
    reverse: 'Reverse Holo', 'reverse-holofoil': 'Reverse Holo',
    '1st-edition': t("1. Auflage", "First edition"), 'unlimited': 'Unlimited'
  };
  const groups = [
    ['Cardmarket', 'EUR', cm?.updated, cmId && 'https://www.cardmarket.com/' + uiLanguage +
      '/Pokemon/Products?idProduct=' + cmId, [[t("Trend", "Trend"), cm?.trend], [t("Holo-Trend", "Foil trend"), cm?.['trend-holo']]]],
    ['TCGplayer', 'USD', tcg?.updated, tcgId && 'https://www.tcgplayer.com/product/' + tcgId,
      tcgPrices.map(([type, value]) => [
      variants[type] ?? type, value?.marketPrice
    ])]
  ];
  for (const [source, currency, updated, url, entries] of groups) {
    const box = element(url ? 'a' : 'div', '', 'price');
    const heading = element('h3', source);
    if (url) {
      box.href = url;
      box.target = '_blank';
      box.rel = 'noopener noreferrer';
      box.title = t('Kartenseite im Browser öffnen', 'Open card page in browser');
      const arrow = element('span', '↗', 'price-link-icon');
      arrow.setAttribute('aria-hidden', 'true');
      heading.append(arrow);
    }
    box.append(heading);
    const valid = entries.filter(([, amount]) => Number.isFinite(amount) && amount > 0);
    for (const [label, amount] of valid) {
      box.append(element('small', label),
        element('strong', new Intl.NumberFormat(t('de-DE', 'en-US'), { style: 'currency', currency }).format(amount)));
    }
    if (!valid.length) box.append(element('small', t("Kein Marktpreis verfügbar", "No market price available")));
    if (valid.length && updated) box.append(element('small', t("Stand ", "Updated ") + String(updated).slice(0, 10)));
    if (!url) box.append(element('small', t('Kein Produktlink verfügbar', 'No product link available')));
    prices.append(box);
  }
  return prices;
}

function renderDetails(card, lang) {
  const detail = $('details');
  const heading = element('div', '', 'card-heading');
  const info = element('div');
  info.append(element('h2', card.name), element('p', cardLabel(card)), ownershipBadge(card, lang));
  heading.append(image(card, 'high'), info);
  const actions = element('div', '', 'actions');
  const target = element('select');
  target.id = 'add-target';
  target.setAttribute('aria-label', t("Zielsammlung", "Destination binder"));
  collectionOptions(target);
  if (defaultCollectionId) target.value = defaultCollectionId;
  const add = element('button', t("Zum Binder", "Add to binder"), 'primary');
  add.id = 'add-card';
  add.disabled = collections.length === 0;
  add.onclick = () => {
    try {
      updateCollection(target.value, entries => {
        const match = entries.find(entry => entry.card.id === card.id && entry.language === lang);
        if (!match) return [...entries, { card, language: lang, quantity: 1 }];
        return entries.map(entry => entry === match ? { card, language: lang, quantity: entry.quantity + 1 } : entry);
      });
      $('status').textContent = t(card.name + ' wurde zu „' + target.selectedOptions[0].text + '“ hinzugefügt.', card.name + ' was added to ' + target.selectedOptions[0].text + '.');
    } catch (error) {
      $('status').textContent = errorText(error);
    }
  };
  actions.append(target, add);
  if (!collections.length) actions.append(element('small', t("Lege im Binder zuerst eine Sammlung an.", "Create a binder first.")));
  detail.replaceChildren(heading, pricePanel(card), actions);
}

async function showCard(brief, lang, fromBinder = false, currentResults = null) {
  const task = ++revision;
  openView('scanner');
  $('results').replaceChildren();
  if (currentResults) {
    const previousIndex = currentResults.indexOf(brief);
    const back = element('button', t("← Zur Trefferauswahl", "← Back to results"));
    back.id = 'back-to-results';
    back.onclick = () => {
      revision++;
      renderResults(currentResults, lang, previousIndex);
    };
    $('results').append(back);
  }
  $('details').replaceChildren();
  if (fromBinder) renderDetails(brief, lang);
  $('status').textContent = t("Karte und Marktpreise werden geladen …", "Loading card and market prices …");
  try {
    const card = await window.cards.card(lang, brief.id);
    if (task !== revision) return;
    renderDetails(card, lang);
    if (currentResults && !document.activeElement?.matches('input, select, textarea')) {
      ($('add-card').disabled ? $('back-to-results') : $('add-card')).focus();
    }
    $('status').textContent = t("Marktpreise über TCGdex", "Market prices via TCGdex");
  } catch (error) {
    if (task !== revision) return;
    $('status').textContent = fromBinder
      ? t("Preisaktualisierung fehlgeschlagen. Gespeicherte Daten werden angezeigt.", "Could not refresh prices. Showing saved data.")
      : t("Karte konnte nicht geladen werden. ", "Could not load the card. ") + errorText(error);
    if (!fromBinder) {
      const retry = element('button', t("Erneut laden", "Retry"));
      retry.onclick = () => showCard(brief, lang, false, currentResults);
      $('details').append(retry);
    }
  }
}

function selectResult(index, focus = true) {
  const buttons = [...$('results').querySelectorAll('.result')];
  if (!buttons.length) return;
  activeResult = Math.max(0, Math.min(index, buttons.length - 1));
  for (const [position, button] of buttons.entries()) {
    const selected = position === activeResult;
    button.tabIndex = selected ? 0 : -1;
    button.classList.toggle('selected', selected);
  }
  if (focus) buttons[activeResult].focus();
}

function renderResults(matches, lang, selected = 0) {
  $('details').replaceChildren();
  $('results').replaceChildren();
  activeResult = -1;
  $('status').textContent = matches.length
    ? (matches.length > 30 ? t('Erste 30 von ' + matches.length + ' Treffern. Suche bei Bedarf genauer.', 'Showing 30 of ' + matches.length + ' results. Refine your search if needed.') : matches.length + t(' Treffer. Wähle den passenden Druck.', ' results. Select the matching printing.'))
    : t("Keine passende Karte erkannt. Prüfe die Sprache oder suche nach Name und Nummer.", "No matching card found. Check the card language or search by name and number.");
  for (const card of matches.slice(0, 30)) {
    const button = element('button', '', 'result');
    const label = element('span');
    label.append(element('strong', card.name), element('small', cardLabel(card)), ownershipBadge(card, lang));
    button.append(image(card), label, element('span', '›'));
    button.onclick = () => showCard(card, lang, false, matches);
    button.onfocus = () => selectResult(matches.indexOf(card), false);
    $('results').append(button);
  }
  if (matches.length) selectResult(selected, !document.activeElement?.matches('input, select, textarea'));
}

function ocrNumbers(text, weight, scores) {
  for (const line of text.toLowerCase().split(/\r?\n/)) {
    for (const [, left, right] of line.matchAll(/\b([a-z0-9]{1,9})\s*[/|⁄]\s*([a-z0-9]{1,9})\b/g)) {
      if (!/^[a-z]{0,4}[0-9oil]{1,4}$/.test(right) || !/\d/.test(left + right)) continue;
      if (/^[a-z]{0,4}\d{1,4}[a-z]?$/.test(left)) {
        const id = number(left);
        scores.set(id, Math.max(scores.get(id) ?? 0, weight));
      }
      // Try OCR lookalikes only in the numeric part, preserving real prefixes such as TG and GG.
      const parts = left.match(/^([a-z]{0,4}?)([0-9oil]{1,4})$/);
      if (parts && /[oil]/.test(parts[2])) {
        const id = number(parts[1] + parts[2].replace(/[oil]/g, char => char === 'o' ? '0' : '1'));
        scores.set(id, Math.max(scores.get(id) ?? 0, weight - 4));
      }
    }
  }
}

function oneEditAway(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;
  if (left.length > right.length) return oneEditAway(right, left);
  let index = 0;
  while (index < left.length && left[index] === right[index]) index++;
  return left.slice(index + (left.length === right.length ? 1 : 0)) === right.slice(index + 1);
}

const cardVariantSuffix = / (ex|gx|v|vmax|vstar)$/;
const regionalPrefix = /^(?:alolan?|galar(?:ian)?|hisui(?:an)?|paldean?) /;

function scanEvidence(result) {
  const titles = (result.title + '\n' + result.nameLine).split(/\r?\n/)
    .map(line => normalize(line.replace(/×/g, 'x')).replace(/\be\s+x\b/g, 'ex'))
    .filter(Boolean);
  const firstLines = result.full.split(/\r?\n/).slice(0, 7).map(normalize);
  const numbers = new Map();
  for (const area of result.numberAreas) ocrNumbers(area, 12, numbers);
  ocrNumbers(result.footer, 12, numbers);
  ocrNumbers(result.full, 7, numbers);
  return {
    titles: [...titles, ...firstLines.filter(Boolean)],
    header: titles.map(line => ' ' + line + ' '),
    phrases: [...new Set(titles.flatMap(line => {
      const words = line.split(' ');
      return words.flatMap((_, index) =>
        [1, 2, 3].map(length => words.slice(index, index + length).join(' ')));
    }))],
    numbers
  };
}

function scoreCard(card, text, evidence) {
  const name = normalize(card.name);
  const id = number(card.localId);
  if (!evidence) {
    const words = normalize(text).split(' ').filter(Boolean);
    const matches = words.every(word => name.includes(word) ||
      number(word) === id || normalize(card.id).split(' ').includes(word));
    return matches ? (name === normalize(text) ? 5 : 1) : 0;
  }
  const exact = evidence.titles.some(line => line === name);
  const contained = evidence.titles.some(line => (' ' + line + ' ').includes(' ' + name + ' '));
  const printed = evidence.numbers.get(id) ?? 0;
  const suffix = name.match(cardVariantSuffix);
  const baseName = suffix ? name.slice(0, -suffix[0].length) : name;
  const species = baseName.replace(regionalPrefix, '');
  const readsEx = evidence.header.some(line =>
    line.includes(' ' + baseName + ' ex ') || line.includes(' ' + baseName + 'ex '));
  const explicitEx = readsEx && suffix?.[1] === 'ex';
  const partial = baseName !== name && evidence.titles.some(line =>
    (' ' + line + ' ').includes(' ' + baseName + ' '));
  const regional = species !== baseName && evidence.header.some(line => line.includes(' ' + species + ' '));
  const fuzzy = !contained && name.length >= 5 &&
    evidence.phrases.some(phrase => oneEditAway(name, phrase));
  let nameScore = exact ? 13 : contained || partial ? 12 : regional ? 10 : fuzzy ? 7 : 0;
  if (explicitEx) nameScore = 23;
  else if (readsEx) nameScore = Math.min(nameScore, 6);
  if (!nameScore && !printed) return 0;
  return nameScore + printed + (printed && nameScore ? 4 : 0) + name.length / 200;
}

const referenceArtwork = new Map();

function artworkCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 20;
  canvas.height = 14;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  return context;
}

function artworkSignature(context, source, x, y, width, height, angle = 0) {
  const { width: sampleWidth, height: sampleHeight } = context.canvas;
  context.resetTransform();
  context.clearRect(0, 0, sampleWidth, sampleHeight);
  context.translate(sampleWidth / 2, sampleHeight / 2);
  context.scale(sampleWidth / (width * 0.64), sampleHeight / (height * 0.30));
  // Rotate around the card center, then select the motif above it.
  context.translate(0, height * 0.16);
  context.rotate(-angle);
  context.translate(-x - width / 2, -y - height / 2);
  context.drawImage(source, 0, 0);
  const rgba = context.getImageData(0, 0, sampleWidth, sampleHeight).data;
  const tone = [], redGreen = [], blueGreen = [];
  for (let i = 0; i < rgba.length; i += 4) {
    const [red, green, blue] = rgba.subarray(i, i + 3);
    tone.push(0.299 * red + 0.587 * green + 0.114 * blue);
    redGreen.push(red - green);
    blueGreen.push(blue - green);
  }
  return [tone, redGreen, blueGreen].map(values => {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const centered = values.map(value => value - mean);
    // Keep nearly flat samples from matching exposure noise.
    const norm = Math.sqrt(Math.max(16 * values.length,
      centered.reduce((sum, value) => sum + value * value, 0)));
    return centered.map(value => value / norm);
  });
}

function artworkSimilarity(reference, sample) {
  const correlations = reference.map((channel, i) =>
    channel.reduce((sum, value, j) => sum + value * sample[i][j], 0));
  return correlations[0] * 0.55 + (correlations[1] + correlations[2]) * 0.225;
}

function scanArtwork(frame) {
  const context = artworkCanvas();
  const signatures = [];
  for (const inset of [0, 0.08, 0.12, 0.16]) {
    for (const angle of [-0.08, 0, 0.08]) {
      for (const shiftY of [-0.035, 0, 0.035]) {
        for (const shiftX of [-0.06, 0, 0.06]) {
          signatures.push(artworkSignature(context, frame, frame.width * (inset + shiftX),
            frame.height * (inset + shiftY), frame.width * (1 - 2 * inset),
            frame.height * (1 - 2 * inset), angle));
        }
      }
    }
  }
  return signatures;
}

function enhanceScanText(context, width, height) {
  const image = context.getImageData(0, 0, width, height);
  const pixels = image.data;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < pixels.length; i += 4) {
    const level = Math.round(pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114);
    pixels[i] = level;
    histogram[level]++;
  }
  const percentile = fraction => {
    const cutoff = width * height * fraction;
    let count = 0;
    for (let level = 0; level < histogram.length; level++) {
      count += histogram[level];
      if (count >= cutoff) return level;
    }
    return 255;
  };
  const low = percentile(0.02);
  const high = percentile(0.98);
  const tones = new Uint8ClampedArray(256);
  for (let level = 0; level < tones.length; level++) {
    // Lift shadow detail before applying contrast on dark camera crops.
    tones[level] = high < 185
      ? 255 * Math.pow(Math.max(0, (level - low) / Math.max(50, high - low)), 0.7)
      : (level - 128) * 1.45 + 128;
  }
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = pixels[i + 1] = pixels[i + 2] = tones[pixels[i]];
  }
  context.putImageData(image, 0, 0);
}

async function rankByArtwork(matches, signatures, lang) {
  const limit = 30;
  const available = matches.filter(match => match.card.image);
  const variants = available.filter(match => cardVariantSuffix.test(normalize(match.card.name)));
  const regional = available.filter(match => regionalPrefix.test(normalize(match.card.name)));
  const selected = new Set(available.slice(0, 12));
  // Keep similar names in the image shortlist when OCR misses a regional prefix or suffix.
  for (const match of [...variants.slice(0, 9), ...regional.slice(0, 9), ...available]) {
    if (selected.size >= limit) break;
    selected.add(match);
  }
  const candidates = [...selected];
  await Promise.all(candidates.map(async match => {
    try {
      const key = lang + ':' + match.card.id;
      let reference = referenceArtwork.get(key);
      if (!reference) {
        const bytes = await window.cards.referenceImage(lang, match.card.id);
        if (!bytes) return;
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }));
        try {
          reference = artworkSignature(artworkCanvas(), bitmap, 0, 0, bitmap.width, bitmap.height);
          if (referenceArtwork.size >= 180) referenceArtwork.delete(referenceArtwork.keys().next().value);
          referenceArtwork.set(key, reference);
        } finally {
          bitmap.close();
        }
      }
      const similarity = Math.max(...signatures.map(sample => artworkSimilarity(reference, sample)));
      // Weak image matches leave the text order alone.
      match.score += Math.max(0, (similarity - 0.32) * 20);
    } catch {
      // Keep the text score when the reference image is unavailable.
    }
  }));
  return matches.sort((a, b) => b.score - a.score);
}

async function findMatches(cards, text, evidence, expansion, lang, onArtwork) {
  const candidates = expansion
    ? cards.filter(card => card.id === expansion.setId + '-' + card.localId)
    : cards;
  const matches = candidates.map(card => ({ card, score: scoreCard(card, text, evidence) }))
    .filter(match => match.score > 0).sort((a, b) => b.score - a.score);
  if (!evidence?.artwork || matches.length <= 1) return matches.map(match => match.card);
  onArtwork?.();
  const ranked = await rankByArtwork(matches, evidence.artwork, lang);
  return ranked.map(match => match.card);
}

async function search(text, evidence = null, task = ++revision, lang = language(),
  expansion = expansions.find(entry => entry.id === $('expansion').value)) {
  $('results').replaceChildren();
  $('details').replaceChildren();
  $('status').textContent = t("Kartenkatalog wird durchsucht …", "Searching the card catalog …");
  try {
    const cards = await window.cards.catalog(lang);
    if (task !== revision) return;
    if (!evidence && !normalize(text)) {
      renderResults([], lang);
      return;
    }
    const matches = await findMatches(cards, text, evidence, expansion, lang, () => {
      $('status').textContent = t("Kartenmotive werden verglichen …", "Comparing card artwork …");
    });
    if (task === revision) renderResults(matches, lang);
  } catch (error) {
    if (task === revision) $('status').textContent = t("Kartensuche fehlgeschlagen. ", "Card lookup failed. ") + errorText(error);
  }
}

function stopCamera() {
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  $('video').srcObject = null;
  $('viewfinder').classList.remove('live');
  $('camera').textContent = t("Kamera starten", "Start camera");
  $('capture').disabled = true;
  $('device').hidden = true;
}

let cameraRevision = 0;
async function startCamera(deviceId) {
  stopCamera();
  const task = ++cameraRevision;
  try {
    const source = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}) }
    });
    if (task !== cameraRevision || $('scanner').hidden) {
      source.getTracks().forEach(track => track.stop());
      return;
    }
    stream = source;
    $('video').srcObject = source;
    await $('video').play();
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (stream !== source) return;
    const cameras = devices.filter(device => device.kind === 'videoinput');
    $('device').replaceChildren(...cameras.map((device, index) =>
      new Option(device.label || t("Kamera ", "Camera ") + (index + 1), device.deviceId)));
    $('device').value = source.getVideoTracks()[0].getSettings().deviceId;
    $('device').hidden = cameras.length < 2;
    $('viewfinder').classList.add('live');
    $('camera').textContent = t("Kamera stoppen", "Stop camera");
    $('capture').disabled = scanning;
    if (!scanning && document.activeElement === $('camera')) $('capture').focus();
  } catch (error) {
    if (task !== cameraRevision) return;
    stopCamera();
    $('status').textContent = t("Kamera konnte nicht geöffnet werden. ", "Could not open the camera. ") + errorText(error);
  }
}

function textSharpness(context, frame, top) {
  const { width, height } = context.canvas;
  context.drawImage(frame, frame.width * 0.12, frame.height * top,
    frame.width * 0.76, frame.height * 0.19, 0, 0, width, height);
  const rgba = context.getImageData(0, 0, width, height).data;
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    const pixel = i * 4;
    gray[i] = 0.299 * rgba[pixel] + 0.587 * rgba[pixel + 1] + 0.114 * rgba[pixel + 2];
  }
  let detail = 0;
  for (let row = 1; row < height - 1; row++) {
    for (let column = 1; column < width - 1; column++) {
      const i = row * width + column;
      const edge = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      // Limit the influence of single saturated reflections and prominent borders.
      detail += Math.min(Math.abs(edge), 60) ** 2;
    }
  }
  return detail / ((width - 2) * (height - 2));
}

async function scanSnapshot(source, x, y, width, height, task) {
  const scale = Math.min(1, 1800 / width, 2400 / height);
  const makeFrame = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    return canvas;
  };
  const draw = frame => frame.getContext('2d').drawImage(source, x, y, width, height,
    0, 0, frame.width, frame.height);
  let best = makeFrame();
  draw(best);
  if (!(source instanceof HTMLVideoElement)) return best;

  const camera = stream;
  const probe = document.createElement('canvas');
  probe.width = 224;
  probe.height = 76;
  const context = probe.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  const score = frame => Math.sqrt((1 + textSharpness(context, frame, 0.04)) *
    (1 + textSharpness(context, frame, 0.79)));
  let bestScore = score(best);
  let frame = makeFrame();
  for (let i = 1; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve, 90));
    if (task !== revision || camera !== stream) break;
    if (source.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) continue;
    draw(frame);
    const currentScore = score(frame);
    if (currentScore > bestScore) {
      bestScore = currentScore;
      [best, frame] = [frame, best];
    }
  }
  return best;
}

// Reads text and artwork from an upright picture that contains just the card.
async function readCard(snapshot, lang) {
  const region = async (left, top, widthFraction, heightFraction, enhance) => {
    const canvas = document.createElement('canvas');
    const cropWidth = snapshot.width * widthFraction;
    const cropHeight = snapshot.height * heightFraction;
    const scale = Math.min(3, 1500 / cropWidth, 1800 / cropHeight);
    canvas.width = Math.max(1, Math.round(cropWidth * scale));
    canvas.height = Math.max(1, Math.round(cropHeight * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(snapshot, snapshot.width * left, snapshot.height * top, cropWidth, cropHeight,
      0, 0, canvas.width, canvas.height);
    if (enhance) enhanceScanText(context, canvas.width, canvas.height);
    const type = enhance ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, 0.94));
    return new Uint8Array(await blob.arrayBuffer());
  };
  const artwork = scanArtwork(snapshot);
  const regions = await Promise.all([
    region(0, 0, 1, 0.25, true),
    region(0.20, 0.13, 0.48, 0.09, true),
    region(0, 0.73, 1, 0.27, true),
    region(0, 0.83, 0.62, 0.17, true),
    region(0.38, 0.83, 0.62, 0.17, true),
    region(0, 0, 1, 1, false)
  ]);
  const result = await window.cards.recognize(regions, lang);
  return { ...scanEvidence(result), artwork };
}

async function scan(source, x, y, width, height) {
  if (scanning) return;
  scanning = true;
  $('capture').disabled = true;
  $('upload').disabled = true;
  const task = ++revision;
  const lang = language();
  const expansion = expansions.find(entry => entry.id === $('expansion').value);
  $('details').replaceChildren();
  $('results').replaceChildren();
  try {
    if (source instanceof HTMLVideoElement) {
      $('status').textContent = t('Schärfstes Kamerabild wird ausgewählt …', 'Selecting the sharpest camera frame …');
    }
    const snapshot = await scanSnapshot(source, x, y, width, height, task);
    if (task !== revision) return;
    $('status').textContent = t("Texterkennung läuft. Beim ersten Scan werden Sprachdaten geladen …", "Reading the card. The first scan downloads language data …");
    const evidence = await readCard(snapshot, lang);
    if (task === revision) await search('', evidence, task, lang, expansion);
  } catch (error) {
    if (task === revision) $('status').textContent = t("Scan fehlgeschlagen. ", "Scan failed. ") + errorText(error);
  } finally {
    scanning = false;
    $('capture').disabled = !stream;
    $('upload').disabled = false;
  }
}

$('scan-tab').onclick = () => openView('scanner');
$('binder-tab').onclick = () => openBinder('');
$('pokedex-tab').onclick = () => openPokedex().catch(console.error);
$('themes-tab').onclick = () => openView('themes');
$('pokedex-query').oninput = renderPokedex;
$('pokedex-owned').onchange = renderPokedex;
$('camera').onclick = () => {
  if (stream) { cameraRevision++; stopCamera(); }
  else startCamera();
};
$('device').onchange = () => startCamera($('device').value);
document.addEventListener('keydown', event => {
  if ($('scanner').hidden || event.defaultPrevented || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  const back = $('back-to-results');
  if (event.key === 'Escape' && back) {
    event.preventDefault();
    back.click();
    return;
  }
  if (target.closest('input, select, textarea, [contenteditable="true"]')) return;
  if (event.code === 'Space' || event.key === ' ') {
    const capture = $('capture');
    const inCardView = !!$('add-card') && !!target.closest('#details, #results');
    if (capture.disabled || (!inCardView && target.closest('button:not(.result):not(#capture)'))) return;
    event.preventDefault();
    if (!event.repeat) capture.click();
    return;
  }
  const results = [...$('results').querySelectorAll('.result')];
  const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
  if (direction && results.length) {
    event.preventDefault();
    selectResult(target.closest('.result') ? activeResult + direction : Math.max(0, activeResult));
    return;
  }
  if (event.key !== 'Enter' && event.code !== 'NumpadEnter') return;
  if (target.closest('a[href]')) return;
  const add = $('add-card');
  const focusedButton = target.closest('button');
  const action = results.length && (!focusedButton || focusedButton.classList.contains('result'))
    ? results[Math.max(0, activeResult)]
    : add && !add.disabled && (!focusedButton || focusedButton === add) ? add : null;
  if (!action) return;
  event.preventDefault();
  if (!event.repeat) action.click();
});
$('capture').onclick = () => {
  const video = $('video');
  if (!video.videoWidth || !video.videoHeight) return;
  const frame = video.getBoundingClientRect();
  const guide = $('guide').getBoundingClientRect();
  const scale = Math.max(frame.width / video.videoWidth, frame.height / video.videoHeight);
  const left = frame.left + (frame.width - video.videoWidth * scale) / 2;
  const top = frame.top + (frame.height - video.videoHeight * scale) / 2;
  scan(video, (guide.left - left) / scale, (guide.top - top) / scale,
    guide.width / scale, guide.height / scale);
};
$('upload').onclick = () => $('photo').click();
$('photo').onchange = async () => {
  const file = $('photo').files[0];
  $('photo').value = '';
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      await scan(bitmap, 0, 0, bitmap.width, bitmap.height);
    } finally {
      bitmap.close();
    }
  } catch {
    $('status').textContent = t("Das Foto konnte nicht geöffnet werden.", "Could not open the photo.");
  }
};
$('lookup-form').onsubmit = event => {
  event.preventDefault();
  search($('query').value);
};
function updateSearchFilter() {
  if ($('query').value.trim()) search($('query').value);
  else {
    revision++;
    $('results').replaceChildren();
    $('details').replaceChildren();
    $('status').textContent = t("Bereit für einen Scan oder eine Suche.", "Ready to scan or search.");
  }
}
$('language').onchange = () => {
  localStorage.setItem('kartenarchiv.card-language', language());
  renderExpansions();
  updateSearchFilter();
};
$('expansion').onchange = updateSearchFilter;
$('binder-query').oninput = renderBinder;
$('collection-filter').onchange = renderBinder;
$('binder-sort').onchange = renderBinder;
$('refresh-binder-prices').onclick = refreshBinderPrices;

function renderManagement() {
  const select = $('manage-binder');
  const selected = select.value;
  select.replaceChildren(...collections.map(collection => new Option(
    collection.name + (collection.id === defaultCollectionId ? t(" · Standard", " · Default") : ''), collection.id)));
  if (collections.some(collection => collection.id === selected)) select.value = selected;
  const available = !!select.value;
  select.disabled = !available;
  $('default-binder').disabled = !available || select.value === defaultCollectionId;
  $('export-binder').disabled = !available;
  $('remove-binder').disabled = !available;
}

function selectedBinder() {
  return collections.find(collection => collection.id === $('manage-binder').value);
}

function binderXml(collection) {
  const doc = document.implementation.createDocument(null, 'kartenarchiv-binder');
  const root = doc.documentElement;
  root.setAttribute('version', '1');
  root.setAttribute('name', collection.name);
  for (const entry of collection.cards) {
    const node = doc.createElement('karte');
    node.setAttribute('sprache', entry.language);
    node.setAttribute('anzahl', String(entry.quantity));
    const card = doc.createElement('katalogdaten');
    card.textContent = JSON.stringify(entry.card);
    node.append(card);
    root.append(node);
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(doc);
}

function parseBinder(xml) {
  const invalid = () => Error(t("Ungültige Binder-Datei. Erwartet wird ein My-Dex-XML-Export.", "Invalid binder file. Choose a My Dex XML export."));
  if (/<!DOCTYPE/i.test(xml)) throw invalid();
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  const name = root.getAttribute('name')?.trim();
  if (root.nodeName !== 'kartenarchiv-binder' || root.getAttribute('version') !== '1' ||
      !name || name.length > 60 || doc.querySelector('parsererror')) throw invalid();
  const entries = new Map();
  for (const node of root.children) {
    const language = node.getAttribute('sprache');
    const rawQuantity = node.getAttribute('anzahl') ?? '';
    const quantity = Number(rawQuantity);
    if (node.nodeName !== 'karte' || !['de', 'en'].includes(language) ||
        !/^[1-9]\d*$/.test(rawQuantity) || !Number.isSafeInteger(quantity) ||
        node.children.length !== 1 || node.firstElementChild.nodeName !== 'katalogdaten' ||
        node.firstElementChild.children.length) throw invalid();
    let card;
    try {
      card = JSON.parse(node.firstElementChild.textContent);
    } catch {
      throw invalid();
    }
    if (!card || typeof card.id !== 'string' || !/^[a-z0-9._-]{1,100}$/i.test(card.id) ||
        typeof card.name !== 'string' || !card.name.trim() ||
        !['number', 'string'].includes(typeof card.localId)) throw invalid();
    const entryId = language + ':' + card.id;
    const total = quantity + (entries.get(entryId)?.quantity ?? 0);
    if (!Number.isSafeInteger(total)) throw invalid();
    entries.set(entryId, { language, quantity: total, card });
  }
  return { name, cards: [...entries.values()] };
}

$('manage-binder').onchange = renderManagement;
$('default-binder').onclick = () => manage(() => {
  const binder = selectedBinder();
  if (!binder) return;
  save(collections, binder.id);
  if ($('add-target')) $('add-target').value = binder.id;
  return t('„' + binder.name + '“ ist jetzt der Standardbinder.', binder.name + ' is now the default binder.');
});
let pendingDeleteId;
$('remove-binder').onclick = () => {
  const binder = selectedBinder();
  if (!binder) return;
  pendingDeleteId = binder.id;
  const dialog = $('delete-dialog');
  $('delete-description').textContent = t(
    'Binder „' + binder.name + '“ mit allen Einträgen endgültig löschen?',
    'Permanently delete "' + binder.name + '" and all its entries?');
  dialog.returnValue = 'cancel';
  dialog.showModal();
};
$('delete-dialog').onclose = () => {
  const binder = collections.find(collection => collection.id === pendingDeleteId);
  pendingDeleteId = undefined;
  if ($('delete-dialog').returnValue !== 'delete' || !binder) return;
  manage(() => {
    save(collections.filter(collection => collection.id !== binder.id));
    if ($('remove-binder').disabled) $('collection-name').focus();
    else $('manage-binder').focus();
    return t('„' + binder.name + '“ wurde gelöscht.', '"' + binder.name + '" was deleted.');
  });
};
$('export-binder').onclick = () => manage(async () => {
  const binder = selectedBinder();
  if (binder && await window.cards.exportBinder(binder.name, binderXml(binder))) {
    return t('„' + binder.name + '“ wurde als XML exportiert.', binder.name + ' was exported as XML.');
  }
});
$('import-binder').onclick = () => manage(async () => {
  const xml = await window.cards.importBinder();
  if (xml === null) return;
  const imported = parseBinder(xml);
  let name = imported.name;
  let copy = 2;
  while (collections.some(collection => collection.name.toLowerCase() === name.toLowerCase())) {
    const suffix = ' (' + copy++ + ')';
    name = imported.name.slice(0, 60 - suffix.length) + suffix;
  }
  const id = crypto.randomUUID();
  save([...collections, { ...imported, id, name }]);
  $('manage-binder').value = id;
  $('collection-filter').value = id;
  renderBinder();
  return t('„' + name + '“ wurde importiert.', name + ' was imported.');
});

async function manage(action) {
  const status = $('manage-status');
  status.textContent = '';
  try {
    status.textContent = await action() ?? '';
  } catch (error) {
    status.textContent = errorText(error);
  }
}

$('new-collection').onsubmit = event => {
  event.preventDefault();
  const input = $('collection-name');
  const name = input.value.trim();
  if (!name || collections.some(collection => collection.name.toLowerCase() === name.toLowerCase())) {
    $('binder-status').textContent = t("Gib einen neuen, eindeutigen Sammlungsnamen ein.", "Enter a new, unique binder name.");
    return;
  }
  try {
    const id = crypto.randomUUID();
    save([...collections, { id, name, cards: [] }]);
    $('collection-filter').value = id;
    input.value = '';
    renderBinder();
    $('binder-status').textContent = t('Sammlung „' + name + '“ angelegt.', 'Created binder ' + name + '.');
  } catch (error) {
    $('binder-status').textContent = errorText(error);
  }
};
renderBinder();
loadPokedex().catch(console.error);

const themeKey = 'kartenarchiv.theme';
const themeTypeKey = 'kartenarchiv.theme-type';
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const storedType = Number(localStorage.getItem(themeTypeKey));
let themeType = Object.hasOwn(pokemonTypes, storedType) ? storedType : 0;
const activeThemeSymbol = $('active-theme-symbol');

function renderThemeSymbol(symbol, type) {
  if (symbol.dataset.iconType === String(type)) return;
  symbol.dataset.iconType = type;
  if (type === 0) {
    symbol.textContent = '✦';
    return;
  }
  symbol.replaceChildren(typeIcon(type));
}

const themeOptions = pokemonTypes.map((labels, type) => {
  const tile = element('li', '', 'theme-tile panel');
  tile.dataset.type = type;
  const title = element('h2', '', 'theme-name');
  const previews = element('div', '', 'theme-previews');
  const variants = ['light', 'dark'].map(mode => {
    const button = element('button', '', 'theme-preview');
    button.type = 'button';
    button.dataset.mode = mode;
    const sample = element('span', '', 'theme-art theme-sample');
    sample.setAttribute('aria-hidden', 'true');
    const symbol = element('span', '', 'theme-symbol');
    renderThemeSymbol(symbol, type);
    sample.append(symbol);
    const label = element('span', '', 'theme-mode');
    button.append(sample, label);
    button.onclick = () => {
      themeType = type;
      localStorage.setItem(themeTypeKey, String(type));
      setThemeMode(mode);
    };
    previews.append(button);
    return { mode, button, label };
  });
  tile.append(title, previews);
  $('theme-list').append(tile);
  return { type, labels: labels ?? ['Standard', 'Default'], title, variants };
});

function updateTitleBarColor() {
  // Resolve the CSS theme color to an opaque sRGB hex value for Windows.
  const context = document.createElement('canvas').getContext('2d');
  context.fillStyle = getComputedStyle(document.querySelector('.title-bar')).backgroundColor;
  context.fillRect(0, 0, 1, 1);
  const rgb = context.getImageData(0, 0, 1, 1).data.subarray(0, 3);
  const color = '#' + Array.from(rgb, channel => channel.toString(16).padStart(2, '0')).join('');
  window.cards.setTitleBarColor(color).catch(error => console.error('Title bar:', error.message));
}

function updateTheme() {
  const preferred = localStorage.getItem(themeKey);
  const mode = preferred === 'light' || preferred === 'dark'
    ? preferred : systemTheme.matches ? 'dark' : 'light';
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.dataset.type = themeType;
  updateTitleBarColor();
  renderThemeSymbol(activeThemeSymbol, themeType);
  $('theme').setAttribute('aria-pressed', String(mode === 'dark'));
  for (const option of themeOptions) {
    const name = t(...option.labels);
    option.title.textContent = name;
    for (const variant of option.variants) {
      const label = variant.mode === 'light' ? t('Hell', 'Light') : t('Dunkel', 'Dark');
      variant.label.textContent = label;
      variant.button.setAttribute('aria-label', name + ' · ' + label);
      variant.button.setAttribute('aria-pressed', String(option.type === themeType && variant.mode === mode));
    }
  }
}

function setThemeMode(mode) {
  localStorage.setItem(themeKey, mode);
  updateTheme();
}

$('theme').onclick = () => setThemeMode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
systemTheme.addEventListener('change', updateTheme);
updateTheme();

