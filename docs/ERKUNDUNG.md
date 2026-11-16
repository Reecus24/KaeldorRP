# Zufällige Welt und freie Erkundung

Unter **Offene Welt** kann jedes Kartenfeld angewählt und bereist werden, auch unerkanntes Gelände außerhalb der festen Orte. X/Y werden in der Oberfläche ab 1 gezählt; Pfeiltasten, Koordinatenfelder, Zoom und Scrollen ergänzen die Maus- und Touchbedienung. Der eigene Standort und die letzten gespeicherten Positionen der Mitspieler sind markiert. „Entdeckte Orte“ führt zu bereits gefundenen Zielen.

Die Welt entsteht einmal aus einem zufälligen Seed und bleibt in MongoDB (`world_atlases`, Dokument `active`) erhalten. Beide Spieler teilen Gelände und Fundorte. Ihre persönlichen Sicht-, Besuchs- und Entdeckungslisten liegen in `player.world.exploration`. Die Spieler-API liefert ausschließlich bekannte Geländefelder. Die Owner-API zeigt die vollständige Welt.

Eine Reise verläuft geradlinig durch angrenzende Felder. Jedes Feld ist begehbar; Ufer sind begehbare Auen, keine Ozeane. Ein diagonaler Schritt zählt √2 Felder. Der Geländefaktor der betretenen Felder bestimmt die Zeit, die geometrische Strecke die Energie. Das gemeinsame Wetter multipliziert die Zeit; der bestehende Reisepicker kann eine zusätzliche Verzögerung und eine Begegnung liefern. Die Vorschau zeigt Zeit einschließlich Wetter, aber vor dem Ereigniswurf. Abfahrt und Ankunft werden über das bestehende Aktivitäts- und Bedürfnissystem verarbeitet.

Erst bei der Ankunft werden Strecke und Umgebung aufgedeckt. Neue Fundorte und feste Orte im Sichtbereich geben einmalig die eingestellte Erfahrung und erscheinen in der Reisechronik. Abbruch lässt den Charakter am Ausgangspunkt; bereits verbrauchte Reiseenergie bleibt verbraucht. Bei der ersten Kartenansicht wird die Umgebung des Startorts ohne Erfahrung sichtbar. Offline-Zeit und regelmäßige Abfragen führen zu denselben Ergebnissen.

## Kartengrafik

Die Landschaft wird als skalierbare, gezeichnete Pergamentkarte dargestellt. Zusammenhängende Geländefelder bilden weich gerundete Farbflächen. Wälder, Berge, Hügel, Moor und Auen erhalten passende Zeichnungen; unbekannte Gebiete bleiben unkartiertes Pergament. Die Grafik verwendet ausschließlich die vom Server freigegebenen Felder. Sie ändert weder Koordinaten noch Wege oder Reisekosten.

Ortsnamen werden mit Abstand verteilt und lassen sich zusammen mit dem Raster über die Kartenleiste ein- und ausblenden. Das Raster ist beim Spielen zunächst verborgen und im Editor sichtbar. Die Karte lässt sich per Maus ziehen, mit Touch verschieben und vergrößern. Eine rote Markierung zeigt den eigenen Standort, blaue Fahnen die Mitspieler und eine gestrichelte Linie den ausgewählten Reiseweg.

Fundorte können ein eigenes `map_icon` erhalten: `hamlet`, `ruins`, `camp`, `grove`, `crossroads` oder `castle`. Im Feldeditor gibt es dafür die Auswahl **Kartensymbol**; bei Ortsvorlagen ist das Feld im JSON optional und wird bei der Generierung übernommen. Bereits erzeugte Orte ohne dieses Feld verwenden ihr bisheriges Vorlagen-Symbol. Gelände-Farben stammen weiterhin aus der gespeicherten Welt und werden als gedeckte Kartenfarben dargestellt.

## Owner-Sandbox

**Sandbox → Offene Welt → Welt & Erkundung** enthält:

- **Weltkarte:** Gelände jedes Felds, zusätzlicher Reisefaktor und frei benannte Fundorte. Fundorte können lokale Aktionen, Kampfbegegnungen und Tagesereignisse anbieten. Fortgeschrittenes Feld-JSON erhält zusätzliche Felder. Konflikte zwischen Editoren werden erkannt; bei einem Konflikt zuerst neu laden.
- **Regeln & Generator:** Kartengröße (8–64 × 8–48), Größe der Landschaftszonen, Ortschance (0–1), Spielminuten/Energie pro Feld, Sichtweite (0–8) und Erfahrung je Entdeckung. Nullwerte sind wirksam. Ein Seed kann eingegeben oder zufällig erzeugt werden.
- **Geländearten:** Name, Beschreibung, Farbe, Gewicht, Reisefaktor und IDs lokaler Aktionen/Kampfbegegnungen. Neue Vorlagen können ergänzt werden.
- **Zufällige Orte:** Gewichte, erlaubte Geländearten, Namensbestandteile, Beschreibung, Aktionen, Kämpfe und Tagesereignisse. Eine leere Gelände-Liste erlaubt alle Geländearten. Gewicht 0/`active: false` schließt die Vorlage aus.

Kartengröße, Landschaftszonen, Ortschance und Vorlagen wirken auf die **nächste Generierung**. Änderungen einzelner Kartenfelder wirken auf neue Reisen in der aktuellen Welt. Reisezeit, Energie, Sichtweite und Entdeckungs-Erfahrung werden bei Abfahrt gespeichert; laufende Reisen behalten diese Regeln. Die Vorlage einer Aktion oder Kampfbegegnung wird weiterhin beim Start der jeweiligen Aktivität gelesen. Bestehende leere Vorlagenlisten, eigene Texte und Nullwerte bleiben beim Neustart erhalten.

**Weltvorschau erzeugen** ändert noch nichts an der aktiven Karte. Erst **Diese Welt übernehmen** ersetzt das Gelände; die alte Version wird in `world_atlas_archives` archiviert. Die Erkundung beginnt dann für jeden Charakter neu. Geld, Ausbildung, Inventar, feste Orte und Aufträge bleiben erhalten. Laufende Erkundungsreisen oder Kämpfe blockieren den Austausch. Charaktere auf einem außerhalb der neuen Grenzen liegenden Feld kehren bei der nächsten Weltabfrage zum Startort zurück. Archive sind Datenbank-Sicherungen; eine Wiederherstellungsoberfläche ist derzeit nicht enthalten.

Die bestehenden handgeschriebenen Orte behalten ihre IDs und editierbaren Prozentpositionen. NPCs und Aufträge bleiben dadurch gültig. **Feste Orte & Wege** bearbeitet diese Ortsdefinitionen; die dekorative Landschaft und festen Wege dieses älteren Editors gelten nur bei deaktivierter freier Erkundung. Bei aktiver Erkundung bestimmt der neue Atlas das Gelände. Zufällige Fundorte verwenden stabile Koordinaten-IDs (`wild_x_y`, intern ab 0). Neue NPCs können diese IDs als Heimat verwenden. Generierte Fundorte erhalten nicht automatisch neue KI-NPCs.

Es gibt keine zusätzlichen externen Dienste oder bezahlten APIs. Die normale Installation benötigt weiterhin ihre MongoDB-Datenbank. Eine lokale Vorschau mit In-Memory-Datenbank muss den Atlas zusammen mit Charakteren und Konfiguration sichern und wiederherstellen.

## Prüfung

`backend/tests/test_exploration.py` prüft Seeds, Validierung, Vorlagenreferenzen, persistente Welt, getrennten Nebel, freie Ziele, Nullwerte, Entdeckung ohne doppelte Erfahrung, Abbruch, Offline-/Polling-Gleichheit, Snapshot-Regeln, lokale Aktionen/Kämpfe sowie Owner-Rechte, Vorschau, Aktivierung und konkurrierende Kartenänderungen. `ExplorationMap.test.jsx` prüft unbekannte Ziele, Tastaturgrenzen, Reiseparameter und Sperrgründe.
