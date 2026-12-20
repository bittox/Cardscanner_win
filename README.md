# Kartenarchiv

Windows-Desktop-App mit Electron für Pokémon-Sammelkarten auf Deutsch und Englisch.

## Start

Die portable Windows-EXE für x64 gibt es unter [GitHub Releases](https://github.com/bittox/Cardscanner_win/releases/latest). Die heruntergeladene Datei lässt sich direkt starten.

### Aus dem Quellcode starten

Node.js (ab Version 22) mit npm installieren. Im Projektordner ausführen:

```powershell
npm install
npm start
```

### Windows-EXE bauen

Unter Windows nach `npm ci` den Befehl `npm run dist:win` ausführen. Die portable EXE landet im Ordner `dist`. Der Dateiname enthält die Version aus `package.json`.

## Nutzung

1. Kartensprache wählen und die Kamera starten. Bei mehreren Kameras lässt sich die Quelle im Auswahlfeld wechseln. Alternativ ein Foto öffnen oder nach Name und Nummer suchen.
2. Die Karte bei gutem Licht gerade in den Rahmen halten und **Scannen** drücken. Die Texterkennung nutzt Name und Kartennummer, um mögliche Drucke vorzuschlagen.
3. Den passenden Treffer auswählen. Die App zeigt verfügbare Preise von Cardmarket in EUR und TCGplayer in USD, wie sie TCGdex bereitstellt.
4. Eine Sammlung wählen und **Zum Binder** drücken. Im Binder lassen sich weitere Sammlungen anlegen, Einträge filtern und einzelne Exemplare entfernen. Ein Klick auf das Kartenbild lädt die Preise erneut.

Die Erkennung läuft lokal. Der erste Scan benötigt Internet für die OCR-Sprachdaten. Der TCGdex-Katalog, Kartenbilder und Preisabfragen benötigen ebenfalls Internet. Sammlungen werden lokal im Electron-Benutzerprofil gespeichert. Marktpreise beziehen sich auf die jeweils ausgewiesene Preisart und Druckvariante. Zustand, Grading und individuelle Verkaufskosten fließen nicht ein.

## Erweiterungsfilter

Das Dropdown beim Scanner verwendet einen lokalen Cardmarket-Stand mit 746 Einträgen aus dem öffentlich einsehbaren I.R.I.S-Verzeichnis (`cardmarket_expansions.json`). Die Zuordnung zu TCGdex basiert auf eindeutigen französischen oder englischen Setnamen. Verknüpfte Einträge erscheinen in der gewählten Kartensprache und schränken sowohl Scan als auch manuelle Suche ein. Einträge ohne Zuordnung oder ohne deutschen bzw. englischen Katalog bleiben ausgegraut. Der Stand wird lokal mitgeliefert.

## Binderverwaltung

Im Bereich **Binder** die **Binderverwaltung** aufklappen. Dort lässt sich der gewählte Binder als Standard für neue Karten setzen, als XML exportieren oder nach Bestätigung löschen. Ein XML-Import erstellt einen eigenen Binder mit den gespeicherten Karten, Sprachen und Stückzahlen. Ist der Name bereits vergeben, erhält der importierte Binder eine fortlaufende Nummer. Wird der Standardbinder gelöscht, übernimmt der erste verbleibende Binder diese Rolle.

## Themes

Unter **Themes** lassen sich Pokémon-Typ und Hell- oder Dunkelmodus für die gesamte Oberfläche wählen. Die Typ-Symbole und die Basisfarben stammen aus der Typentabelle im bereitgestellten Screenshot von [PokéWiki](https://www.pokewiki.de/Typen). Die Symbole liegen lokal als PNG vor.
