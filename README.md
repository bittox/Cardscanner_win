# My Dex

An Electron desktop app for scanning and organizing German and English Pokémon trading cards on Windows and macOS.

## Getting started

Download the installer for your platform from [GitHub Releases](https://github.com/bittox/Cardscanner_win/releases/latest):

- **Windows x64:** `My-Dex-<version>-Windows-x64.exe`. If you are using the portable 0.1.0 release, run the installer once to switch to automatic updates.
- **macOS (Apple Silicon and Intel):** `My-Dex-<version>-macOS-universal.dmg`. Open the DMG and drag My Dex into Applications. The first time you start the camera, grant camera access. If denied, allow access in System Settings → Privacy & Security → Camera and restart the app. Ad-hoc-signed releases are not notarized and macOS may block them; use a trusted Developer ID-signed/notarized build for normal distribution. Only distribution-signed releases support automatic updates on macOS; otherwise use Help → Updates / Releases to download the next version manually.

Windows and distribution-signed macOS installations check GitHub Releases at startup and install downloaded updates when you quit. Existing Kartenarchiv installations update to My Dex using the same profile, keeping their binders and preferences. Binder XML files can be moved between platforms; local collections do not automatically sync between computers.

### Run from source

Install Node.js 22 (22.12 or newer) with npm, then run these commands from the project directory on either platform:

```sh
npm ci
npm start
```

### Build and release

- Windows: `npm ci && npm run dist:win` (on Windows).
- macOS: `npm ci && npm run dist:mac` (on macOS with Apple developer command-line tools). This creates one Universal DMG for both Mac architectures. The default local build is ad-hoc signed and uses manual updates. The Developer ID-signed build additionally generates the ZIP and macOS updater metadata.
- `npm test` checks the shared version, build configuration, signing behavior and source syntax.

The repository is the single source of truth for both platforms. Keep its existing name and app ID to preserve the established Windows updater and user profile. The GitHub Actions workflow **My Dex – Windows and macOS** audits dependencies, builds both platforms on pull requests and manual workflow runs, and starts the packaged apps to test navigation, binder creation, Pokédex, themes and OCR without publishing. For a public release:

1. Update `package.json` and `package-lock.json` together (`npm version <version> --no-git-tag-version` if the version needs changing).
2. Merge the changes into the release branch (`scan-genauigkeit`). Verify both artifact builds and test the app on Windows and macOS before shipping.
3. Create and push a new tag matching the version, e.g. `v0.1.5`, from that merged commit. Do **not** create a separate Windows release or reuse an existing tag.
4. GitHub Actions builds both installers in parallel from that exact commit, checks the package names and version, and publishes **one** GitHub Release only when both builds and the production dependency audit succeed. The Windows `latest.yml` is included in every release. Developer ID-signed Mac builds additionally include `latest-mac.yml`. If a build fails, no new release is published. Test builds are available as workflow artifacts.

### Enable signed macOS releases and automatic updates

An Apple Developer ID Application certificate and notarization credentials are required. Store the certificate (.p12 encoded as base64) and its password as GitHub Actions secrets `MAC_CSC_LINK` and `MAC_CSC_KEY_PASSWORD`, plus `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`. Add a repository Actions variable `MAC_SIGNED_RELEASES` with the value `true`. The release build fails if any credential is missing. Once enabled, keep signing enabled for all subsequent releases and retain the same signing identity. Pull-request builds remain ad-hoc-signed and never use these secrets.

For local signing, export the corresponding electron-builder environment variables (`CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`, `MAC_SIGNED_RELEASES=true`) before running `npm run dist:mac`. Do not commit credentials.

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
