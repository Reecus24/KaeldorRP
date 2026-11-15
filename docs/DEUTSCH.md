# Deutsche Spielsprache

Kaeldor verwendet Deutsch für Spieloberfläche, Navigation, Meldungen, Standardinhalte und die Owner-Sandbox. Zahlen, Uhrzeiten und Datumsangaben werden im deutschen Format angezeigt. Die Sprache benötigt weder eine Übersetzungs-API noch ein laufendes KI-Modell.

## Inhalte und Spielstände

Beim ersten Start dieser Version übersetzt `german_text_v1` ausschließlich unveränderte Standardtexte. Originale geänderter Inhaltsdokumente und der Konfiguration werden in `language_archive` abgelegt. Eigene Namen und Beschreibungen, Nullwerte, leere Listen, gelöschte Einträge, zusätzliche Felder, Preise und Wahrscheinlichkeiten bleiben erhalten. Der Vorgang kann nach einer Unterbrechung erneut ausgeführt werden und wird nach erfolgreichem Abschluss nicht wiederholt.

Bereits gezogene Tagesereignisse, Wetter und gespeicherte Auftragsdefinitionen erhalten ebenfalls nur die übersetzten Standardtexte. Würfe, Kosten, Fortschritt und Belohnungen bleiben bestehen. Eigene Chatnachrichten, freie Aktionen, Notizen und Gesprächserinnerungen werden nicht umgeschrieben. Daher bleiben frühere Gespräche und selbst geschriebene fremdsprachige Inhalte in ihrer ursprünglichen Sprache erhalten.

Alle IDs, API-Felder und JSON-Schlüssel bleiben stabil. So funktionieren Kartenverbindungen, Gegenstände, Berufe, Kampfergebnisse und eure eigenen Sandbox-Regeln weiter. Im erweiterten JSON-Editor werden diese technischen Schlüssel weiterhin unverändert angezeigt.

## Neue Texte ergänzen

- Neue spielbare Standardinhalte vorzugsweise direkt auf Deutsch verfassen. IDs unabhängig vom sichtbaren Namen vergeben.
- Für vorhandene englische Systemtexte den Eintrag in `frontend/src/locales/de.json` ergänzen. `de()` übersetzt ausschließlich Anzeigetext. Formularwerte, IDs und Nachrichten dürfen nicht durch diese Funktion laufen.
- Platzhalter wie `{0}` und `{1}` unverändert erhalten. Eingesetzte Namen und Zitate werden nicht erneut übersetzt.
- Danach `python scripts/sync_german_catalog.py` ausführen. Das Skript prüft Platzhalter und synchronisiert den Katalog mit `backend/locales/de.json`.
- Bestehende Übersetzungen lassen sich in der Sandbox wie andere Inhalte frei ändern. Eine neue Übersetzung im Katalog überschreibt bereits bearbeitete Datenbanktexte nicht.

Die Regressionstests prüfen Kataloggleichheit, unveränderte Spielregeln, Nullwerte, Löschungen, eigene Texte, deutsche Zahlenformate und gespeicherte Ereignisse. Die Browserprüfung umfasst Desktop und Mobilansicht.
