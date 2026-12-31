# Companion API

The desktop program serves this API while **Phone** → *Allow connections from the local network* is on. It is off by default.

- Base URL: `http://<PC address>:47800/api/v1`
- Every request needs `Authorization: Bearer <pairing code>`. Dashes in the code are optional.
- Only private network addresses (and localhost) are accepted.
- The traffic is **not encrypted**. Anyone who can read the network traffic can read the pairing code, so use it on trusted networks only.
- After 10 wrong codes an address is blocked for one minute.

| Method and path | Request | Answer |
| --- | --- | --- |
| `GET /status` | | `{app, version, api}` |
| `POST /scan?language=de\|en` | upright JPEG showing just the card, up to 8 MB | `{total, matches: [card]}`, best match first, at most 30 |
| `GET /search?language=de\|en&q=…` | | same as `/scan` |
| `GET /cards/{language}/{id}` | | card with `rarity`, `prices: [{source, currency, label, amount}]`, `owned: [{binderId, binderName, quantity}]` |
| `GET /theme` | | `{type, mode}`: the theme chosen on the PC; `type` 0 (default) to 18, `mode` `light` or `dark` |
| `GET /binders` | | `{defaultBinderId, binders: [{id, name, cards}]}` |
| `GET /binders/{id}` | | `{id, name, cards: [card + quantity, cardmarketEur]}` |
| `POST /binders/{id}/cards` | `{"language":"de","cardId":"swsh1-25","delta":1}` (`1` or `-1`) | `{quantity}` |

A `card` is `{id, language, name, localId, setName, image}`. `image` is a TCGdex base URL (append `/low.webp` or `/high.webp`) or `null`.

Errors use the HTTP status and `{"error": "message"}`: `400` invalid request, `401` wrong code, `404` not found, `409` a scan is already running, `413` too large, `429` blocked, `502` the lookup failed, `503`/`504` the program is not ready or did not answer in time.

A scan from the phone also shows its results in the Scanner view on the PC.

## QR code

`mydex://pair?v=1&port=47800&code=<12 characters>&host=<address>[&host=<address>…]`

The PC lists all its local addresses; the phone uses the first one that answers. If the PC gets a new address, scan the QR code again.
