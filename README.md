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

## Android companion app

Download the APK from the [latest release](https://github.com/bittox/My-Dex/releases/latest), or build it yourself. The app in [`android/`](android/) turns an Android phone (8.0 or later) into the camera for My Dex. Photograph a card, pick the printing on the phone, and add it to a binder. You can also search the catalog and browse your binders. Card recognition and your collections stay on the PC. The app has the look of the desktop program and takes over the theme chosen there.

1. Put the PC and the phone on the same network.
2. In My Dex on the PC, open **Handy** (Phone) and switch on *Allow connections from the local network*. If Windows Firewall asks, allow private networks.
3. In the phone app, tap **Scan QR code** and point it at the code on the PC.

The PC app has to be running while you use the phone. The connection is not encrypted, so only switch it on in networks you trust. The API is described in [`companion-api.md`](companion-api.md).

To build the app, open `android/` in Android Studio, or run this with JDK 17 or later and an Android SDK (`ANDROID_HOME`):

```powershell
cd android
.\gradlew.bat assembleDebug
```

The result is `android/app/build/outputs/apk/debug/app-debug.apk`.

## Expansion filter

The scanner dropdown uses a bundled snapshot of 746 Cardmarket entries from the public I.R.I.S. directory (`cardmarket-expansions.json`). Entries are matched to TCGdex by unique French or English set names. Linked expansions appear in the selected card language and filter both scan results and manual searches. Entries without a match or a catalog in the selected language are grayed out.

## Managing binders

In **Binder**, expand **Binderverwaltung** (Manage Binders). You can set the selected binder as the default for new cards, export it as XML, or delete it after confirmation. Importing an XML file creates a separate binder with the saved cards, languages, and quantities. If the name is already in use, the app appends a number. If you delete the default binder, the first remaining binder becomes the default.

## Themes

Under **Themes**, choose a Pokémon type and light or dark mode for the entire interface. The type icons and base colors come from the [PokéWiki type chart](https://www.pokewiki.de/Typen). The icons are bundled as PNG files.
