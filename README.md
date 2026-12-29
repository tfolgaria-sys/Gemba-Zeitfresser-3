# GEMBA 3.0 – Mission Zeitrettung

Eigenständige, öffentliche Testversion für GitHub Pages. **Verbessern wir unsere Arbeit – nicht die Menschen.** Dieses Projekt verändert die alte GEMBA-Version nicht.

## Starten

Ein statisches Projekt ohne Build, ohne Paketinstallation oder Tracker. Auf GitHub Pages: Settings → Pages → Deploy from a branch → main / (root) → Save. Geplante Adresse: https://tfolgaria-sys.github.io/Gemba-Zeitfresser-3/

Lokal: `python -m http.server 8000`, dann http://localhost:8000. Ein HTTPS-Host ist für Offline/PWA auf echten Geräten notwendig.

## Die Mission

- Zeitfresser melden: Titel und **Team / Person** sind Pflicht (Teambezeichnung oder freigegebenes Kürzel genügt).
- Gemeinsam darüber nachdenken: in der GEMBA-Runde mit Agenda, Timer, Vollbild und Abstimmung.
- Entscheiden: **Verbessern**, **Später prüfen** (Wiedervorlage erforderlich) oder **Bewusst bleiben lassen** (Begründung erforderlich). Status und Teamentscheidung sind getrennt. Zurückgestelltes zählt nicht als aktives Potenzial oder bestätigter Gewinn. Notwendige Pflichtaufgaben nicht einfach einstellen.
- Messen: Vorher-/Nachher-Rechner, bestätigte Ersparnis in Minuten pro Monat. Keine Schätzung als tatsächliche Ersparnis werten.
- Lösungen, Anleitung und Prompts in der Schatzkiste teilen, KI-Bingo nutzen.
- In der Anleitung steht alles noch einmal humorvoll – inklusive Büro-Monstern.
- Moderationscockpit mit Entscheidungsbedarf, Wiedervorlagen, Feedback, Änderungsverlauf und automatisch aus den Daten berechnetem Wochenbericht zum Drucken/Herunterladen. Keine automatische Zustellung. Die Moderationsansicht ist keine separate Sicherheitsrolle.
- Feedback mit Kategorie und Rückmeldung; lokaler Export. Verlauf für die letzten 100 Änderungen insgesamt mit vorherigen Datensatzversionen zum Wiederherstellen. Kein revisionssicheres Audit-Log.
- QR-Code zur geplanten öffentlichen Adresse; Offline-App, JSON-Backup, CSV-Export, Druckvorlagen und getrennte Beispieldemo.

## Daten und Datenschutz

Öffentlicher Quellcode, keine echten Daten im Repository. In dieser Auslieferung ist Team-Sync **deaktiviert**. Alle normalen Einträge bleiben im Browser (lokaler Speicher `gemba-zf3-local`). Dies ist keine geschützte Unternehmensumgebung; bitte nur fiktive oder freigegebene anonymisierte Beispiele nutzen. Verschiedene Geräte teilen lokale Daten nicht. Lokaler Speicher ist kein Backup. Die Demo wird vollständig getrennt gehalten.

Für die Übernahme älterer Daten: aus alter App exportieren, als JSON in der neuen App zunächst lokal importieren und prüfen. Die alte App und ihr lokaler Speicher werden nicht automatisch ausgelesen oder verändert. Fehlende Team-/Personenangaben aus Altbeständen werden nicht erfunden: sie müssen bei Bearbeitung ergänzt werden. Vor Team-Sync alle vervollständigen. Import führt zusammen und bewahrt vorhandene abweichende IDs; bestehende Einstellungen bleiben erhalten.

Vor realem Teameinsatz: Zustimmung und organisatorische Freigaben einholen, separaten neuen Firebase-Webprojekt- und Datenbankzugang einrichten, keine alte Konfiguration übernehmen. `firebase-config.js` enthält absichtlich null. `firebase.rules.example.json` ist ein Ausgangspunkt (nicht produktiv geprüft); Mitgliedschaftsliste `gembaZeitfresser3Members/<uid>` nur administrativ setzen, E-Mail/Passwort-Auth und Regeln in einem Testprojekt ausprobieren. Datenpfad `gemba_zeitfresser_3/team`. Keine Admin-Schlüssel, Passwörter oder realen Datensätze im Repository ablegen. Team-Sync arbeitet mit Revisionen und Konflikterkennung; offline befindliche Team-Änderungen bleiben bis zur Bestätigung nur im Tab. Backup erforderlich.

## Test

`node --test tests/*.test.mjs`: Unit-, Render- und Mock-Sync-Tests; keine tatsächliche Firebase-Verbindung. Optional `python tests/browser_test.py` mit Playwright und Chromium, bei laufendem lokalem Server. PWA und echte Teamkonfiguration separat auf Zielgeräten prüfen.

## Veröffentlichung

Repository und Seite bewusst unabhängig vom Vorgänger. QR-Code erst nach erfolgreicher Veröffentlichung und Freigabe verteilen.
