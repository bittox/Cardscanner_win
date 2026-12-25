# My Dex

An Electron desktop app for scanning and organizing German and English Pokémon trading cards on Windows.

## Getting started

Download and run the Windows x64 installer from [GitHub Releases](https://github.com/bittox/Cardscanner_win/releases/latest). If you are using the portable 0.1.0 release, run the installer once to switch to automatic updates.

The installed app checks GitHub Releases when it starts, downloads available updates in the background, and installs them when you close the app. Existing Kartenarchiv installations update to My Dex using the same profile, keeping their binders and preferences.

### Run from source

Install Node.js 22 or later with npm and run these commands from the project directory.

```powershell
npm install
npm start
```

### Build the Windows executable

On Windows, run `npm ci` followed by `npm run dist:win`. The installer, its blockmap, and `latest.yml` are written to `dist`. Attach all three to the GitHub release for the version in `package.json`.

## Usage

1. Select the card language and start the camera. If several cameras are connected, select the one you want from the dropdown. You can also open a photo or search by card name and number.
2. In good lighting, hold the card straight inside the frame and click **Scannen** (Scan). The app reads the card name and number to suggest possible printings.
3. Select the matching printing. The app displays available Cardmarket prices in EUR and TCGplayer prices in USD, as provided by TCGdex.
4. Choose a collection and click **Zum Binder** (Add to Binder). In the binder, you can create more collections, filter entries, and remove individual copies. Click a card image to refresh its prices.

Text recognition runs locally. The first scan needs an internet connection to download the OCR language data. The TCGdex catalog, card images, and price lookups also require internet access. Collections are stored locally in the Electron user profile. Market prices apply to the displayed price type and printing and exclude card condition, grading, and individual selling costs.

## Expansion filter

The scanner dropdown uses a bundled snapshot of 746 Cardmarket entries from the public I.R.I.S. directory (`cardmarket-expansions.json`). Entries are matched to TCGdex by unique French or English set names. Linked expansions appear in the selected card language and filter both scan results and manual searches. Entries without a match or a catalog in the selected language are grayed out.

## Managing binders

In **Binder**, expand **Binderverwaltung** (Manage Binders). You can set the selected binder as the default for new cards, export it as XML, or delete it after confirmation. Importing an XML file creates a separate binder with the saved cards, languages, and quantities. If the name is already in use, the app appends a number. If you delete the default binder, the first remaining binder becomes the default.

## Themes

Under **Themes**, choose a Pokémon type and light or dark mode for the entire interface. The type icons and base colors come from the [PokéWiki type chart](https://www.pokewiki.de/Typen). The icons are bundled as PNG files.
