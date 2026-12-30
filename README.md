# GEMBA 3.1 – GEMBA-Zentrale · Team Edition

Eigenständige, öffentliche Testversion für GitHub Pages. **Verbessern wir unsere Arbeit – nicht die Menschen.** Dieses Projekt verändert die alte GEMBA-Version nicht.

## Starten

Ein statisches Projekt ohne Build, ohne Paketinstallation oder Tracker. Auf GitHub Pages: Settings → Pages → Deploy from a branch → main / (root) → Save. Geplante Adresse: https://tfolgaria-sys.github.io/Gemba-Zeitfresser-3/

Lokal: `python -m http.server 8000`, dann http://localhost:8000. Ein HTTPS-Host ist für Offline/PWA auf echten Geräten notwendig.

## Die Mission

- Smartphone-Zentrale: große Schnellaktionen für neue Zeitfresser, erledigte Nachträge, Board, Team, Runde und Lösungen. Mobile Schnellnavigation.
- Namensliste mit stabilem Personenbezug, Standort und Inaktiv-Markierung; im Team-Modus ausschließlich durch ein separat freigegebenes Admin-Konto bearbeitbar. Nur betrieblich genehmigte Namen / Kürzel erfassen.
- Offline erledigte GEMBAs können mit Person, Datum und Lösung nachgetragen werden. Die Erfassung ist als Nachtrag gekennzeichnet. Keine künstliche Ersparnis oder individuelle Bestenliste.
- Gemeinsames Team-Passwort ohne E-Mail-Eingabe für Kollegen; Administrator meldet sich separat per E-Mail und Passwort an. Individuelle Identität lässt sich beim gemeinsamen Passwort nicht verifizieren. Abstimmungen zählen je Browser, nicht je verifizierter Person. 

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

Öffentlicher Quellcode, keine echten Daten im Repository. Firebase-Konfiguration für den separaten Spark-Tarif ist eingebaut. Team-Sync erfordert zwei ausdrücklich freigegebene Konten; ohne Anmeldung bleiben normale Einträge im Browser (lokaler Speicher `gemba-zf3-local`). Dies ist keine geschützte Unternehmensumgebung; bitte nur fiktive oder freigegebene anonymisierte Beispiele nutzen. Verschiedene Geräte teilen lokale Daten nicht. Lokaler Speicher ist kein Backup. Die Demo wird vollständig getrennt gehalten.

Für die Übernahme älterer Daten: aus alter App exportieren, als JSON in der neuen App zunächst lokal importieren und prüfen. Die alte App und ihr lokaler Speicher werden nicht automatisch ausgelesen oder verändert. Fehlende Team-/Personenangaben aus Altbeständen werden nicht erfunden: sie müssen bei Bearbeitung ergänzt werden. Vor Team-Sync alle vervollständigen. Import führt zusammen und bewahrt vorhandene abweichende IDs; bestehende Einstellungen bleiben erhalten.

## Einmalige Firebase-Freigabe (Spark)

Projekt: `gemba-zeitfresser-3`, Realtime Database Belgien/europe-west1. Kein Blaze-Upgrade, kein kostenpflichtiges Backend. Die Web-Konfiguration im öffentlichen Repository ist kein Zugangsschlüssel; die Regeln und Firebase Authentication schützen die Daten.

1. In Firebase Authentication mit E-Mail/Passwort zwei Nutzer manuell anlegen: die technische Adresse `gemba-team@zeitfresser.invalid` mit einem starken Team-Passwort (kein echtes Postfach; Rücksetzung durch Projektadministrator) und ein separates Admin-Konto mit eigener E-Mail und starkem Passwort. Passwörter niemals in Chat oder GitHub eingeben. Keine offene Registrierung in der App. Die technische Adresse ist öffentlich, das Passwort nicht.
2. Auf der Firebase-Konsole ausschließlich die beiden Nutzer-UIDs mit dem booleschen Wert `true` unter `gembaZeitfresser3Members/<uid>` freigeben. Zusätzlich **nur** die Admin-UID unter `gembaZeitfresser3Admins/<uid>` auf `true` setzen. Keine anderen UID-Freigaben.
3. Regeln aus `firebase.rules.example.json` in der Konsole veröffentlichen und testen. Root bleibt gesperrt. Die Namensliste liegt getrennt bei `gemba_zeitfresser_3/people/<id>`; nur Admin kann dort anlegen und bearbeiten. Kein Löschen per Client, Inaktiv-Markierung erhält Zuordnungen. Teamdatenpfad `gemba_zeitfresser_3/team` mit Revisionsprüfung.
4. Erst mit zwei Testgeräten und fiktiven Daten prüfen: Team-Passwort, Admin-Zugang, Namensverwaltung, Nachtrag, Sync und Rechte. Vor Verwendung mit echten Kollegen betriebliche Freigabe und Datenschutz klären.
5. Bei Passwortverlust oder Weitergabe das Team-Passwort ändern und bei Bedarf Sitzungen widerrufen bzw. die alte UID-Freigabe entfernen. Teamzugang kann nicht einzelnen Personen entzogen werden. Admin-Konto und Passwort separat halten. Auf gemeinsam genutzten Geräten nicht dauerhaft angemeldet bleiben.

Lokale Daten werden nicht automatisch hochgeladen. Die Namensliste wird getrennt synchronisiert; der Team-JSON-Export enthält sie zur Sicherung, der Team-Import verändert sie ausdrücklich nicht. Admin trägt Namen nach Prüfung wieder ein. Team-Sync arbeitet mit Revisionen und Konflikterkennung; Offline-Team-Änderungen bleiben bis zur Bestätigung nur im Tab. Backup erforderlich.

## Test

Beim Update von älteren PWA-Versionen werden JS- und CSS-Module versioniert geladen; der Service Worker aktualisiert die App-Shell, ohne einen laufenden Tab automatisch neu zu laden.

`node --test tests/*.test.mjs`: Unit-, Render- und Mock-Sync-Tests; keine tatsächliche Firebase-Verbindung. Optional `python tests/browser_test.py` mit Playwright und Chromium, bei laufendem lokalem Server. PWA und echte Teamkonfiguration separat auf Zielgeräten prüfen.

## Veröffentlichung

Repository und Seite bewusst unabhängig vom Vorgänger. QR-Code erst nach erfolgreicher Veröffentlichung und Freigabe verteilen.
