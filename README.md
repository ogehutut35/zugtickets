# Meine Zugtickets

Eine installierbare Web-App (PWA) für Fernzug-Fahrkarten: Strecke, Datum, Zug, Preis, Tarif und Status
(anstehend, gefahren, nicht benutzt) samt Erstattung.
Fotos und Dateien lassen sich an Tickets anhängen oder im Bereich „Dokumente“ ablegen.
Funktioniert offline und gleicht sich über Supabase zwischen Handy und Laptop ab.
Optional zeigt die App im Tab **Travelynx** live, in welchem Zug du bei [Travelynx](https://travelynx.de) eingecheckt bist,
checkt dich auf Wunsch direkt ein und schlägt nach der Fahrt vor, echte Ankunft und Verspätung ins passende Ticket zu übernehmen
(die Tokens bleiben nur auf dem Gerät).

Die App läuft über **GitHub Pages**: https://ogehutut35.github.io/zugtickets/

## Ticket aus PDF einlesen

Im Formular „Neues Ticket“ ganz oben: **📄 Ticket aus PDF einlesen**. Die App liest das Bahn-PDF nur auf dem Gerät (pdf.js), füllt Strecke, Datum, Zeiten, Zugnummern, Umstiege, Platz, Preis, Tarif, Klasse, BahnCard und Auftragsnummer aus und hängt das PDF an. Bei Hin- und Rückfahrt in einem PDF wird nach dem Speichern die Rückfahrt als zweites Ticket vorbereitet.

## Automatisch

- **Ticket per „Teilen“ (Android, installierte App):** PDF in der Mail-App teilen → „Zugtickets“. Die Datei bleibt auf dem Gerät (Service Worker legt sie kurz ab), das Formular wird ausgefüllt.
- **Verspätung von Travelynx:** Bei Tickets, die man selbst auf „Gefahren“ gesetzt hat, werden Ankunft und Verspätung eingetragen. Den Status ändert die App nie selbst.
- **Erinnerungen** oben in „Tickets“: Einchecken kurz vor der Abfahrt, nicht beantragte Entschädigung, Sicherung älter als 30 Tage.

## Dateien

| Datei | Wofür |
|---|---|
| `index.html` | Aussehen und Aufbau der App |
| `app.js` | Logik: Tickets, Status, Statistik, Anmeldung, Abgleich |
| `config.js` | Verbindung zu Supabase (Projekt-URL und öffentlicher Key) |
| `supabase.sql` | In Supabase ausführen: legt Tabellen, den privaten Dateispeicher und die Zugriffsregeln an. Kann gefahrlos erneut ausgeführt werden. |
| `supabase-2fa.sql` | Optional: erzwingt die Zwei-Faktor-Anmeldung auf dem Server. Nur ausführen, wenn du 2FA nutzt (dann in `app.js` `MFA_AN` auf `true` setzen). |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installieren aufs Handy und Offline-Modus |
| `netlify.toml` | Alte Einstellungen für Netlify (wird nicht genutzt; die App läuft über GitHub Pages) |
| `supabase/functions/travelynx/index.ts` | Optional: Vermittler (Supabase Edge Function) zum Ein- und Auschecken bei Travelynx aus der App |
| `vendor/` | Supabase-Bibliothek (Version 2.120.0), Bahnhofsliste `stations.js` (Stationsdaten der DB Station&Service AG, CC BY 4.0, über das npm-Paket db-stations; dazu die Travelynx-Schreibweisen der Bahnhofsnamen aus Travel-Status-DE-IRIS von Birte Kristina Friesel, Lizenz wie Perl) und pdf.js (für die PDF-Anzeige, Apache-2.0), lokal mitgeliefert, damit die App offline startet |

## Einrichten

1. **GitHub Pages:** Repo → Settings → Pages → „Deploy from a branch“ → Branch `main`, Ordner `/ (root)`.
   Es gibt nichts zu bauen. Die App ist danach unter `https://<name>.github.io/zugtickets/` erreichbar.
2. **Supabase:** Neues Projekt anlegen → „SQL Editor“ → Inhalt von `supabase.sql` einfügen → „Run“.
3. **Supabase → Authentication → URL Configuration:** Bei „Site URL“ die Adresse der App eintragen
   (die GitHub-Pages-Adresse, damit der Bestätigungslink in der Anmelde-Mail auf die App zeigt).
4. **`config.js`:** Projekt-URL und den `anon`/`publishable` Key eintragen
   (Supabase → Project Settings → API). Niemals den `service_role`/`secret` Key.

Ohne Eintrag in `config.js` speichert die App nur auf dem jeweiligen Gerät.

## Aufs Handy

Adresse der App öffnen, dann
- **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“
- **Android (Firefox):** Menü → „Zum Startbildschirm hinzufügen“
- **iPhone (Safari):** Teilen → „Zum Home-Bildschirm“

## Optional: Bei Travelynx aus der App einchecken

Travelynx erlaubt das Ein- und Auschecken nicht direkt aus dem Browser. Deshalb läuft es über einen kleinen
Vermittler in deinem Supabase-Projekt. Er prüft, dass du angemeldet bist, spricht nur mit travelynx.de,
kann nur einchecken, Ziel ändern/auschecken und rückgängig machen und speichert nichts.

1. Supabase-Dashboard → **Edge Functions** → neue Funktion anlegen („Via Editor“).
2. Name: `travelynx` (genau so). Den Inhalt von `supabase/functions/travelynx/index.ts` einfügen → **Deploy**.
3. In den Einstellungen der Funktion **„Verify JWT“ / „Enforce JWT verification“ ausschalten**
   (die Funktion prüft die Anmeldung selbst; sonst scheitert die Rückfrage des Browsers).
4. Bei travelynx.de → Konto → API einen **Travel-Token** erzeugen und in der App im Tab Travelynx → „Einchecken aus der App“ speichern.

Optional trägt die App gefahrene Fahrten automatisch bei Travelynx ein (Travelynx-Tab → Verbindung → „Gefahrene Fahrten automatisch eintragen“). Dafür braucht es einen **Import-Token** von travelynx.de und den Vermittler in der aktuellen Fassung (er kennt dann zusätzlich die Aktion `import`). Wer den Vermittler schon eingerichtet hat, ersetzt den Code und deployt ihn neu.

Bahnhofsnamen übersetzt die App vor dem Senden in die Schreibweise, die Travelynx erwartet (z. B. „Frankfurt (Main) Hbf“ → „Frankfurt(Main)Hbf“).

Läuft die App unter einer anderen Adresse, diese oben in `ALLOWED_ORIGINS` ergänzen und den Vermittler neu deployen.

## Optional: Ende-zu-Ende-Verschlüsselung

Unter **Mehr → Verschlüsselung** lässt sich einschalten, dass Tickets, Dokumente und Dateien auf dem Gerät verschlüsselt werden (AES-256-GCM, Web Crypto), bevor sie zu Supabase gehen. Supabase speichert dann nur Zeichensalat.

- Der Datenschlüssel liegt im Klartext nur auf deinen Geräten. Online liegt er nur verschlüsselt in der Zeile `zt-keys` der Tabelle `tickets` – einmal mit dem Verschlüsselungs-Passwort, einmal mit dem Wiederherstellungs-Schlüssel (PBKDF2-SHA-256, 600 000 Runden).
- An der Datenbank muss nichts geändert werden.
- Auf einem neuen Gerät fragt die App nach dem Login einmal nach dem Verschlüsselungs-Passwort.
- **Ohne Passwort und ohne Wiederherstellungs-Schlüssel sind die Online-Daten nicht mehr lesbar.** Es gibt bewusst keinen Weg über E-Mail oder Server.
- Sichtbar bleibt für Supabase nur, dass es Einträge gibt, wie viele, wie groß und wann sie geändert wurden.

## Sichern und wiederherstellen

Unter **Mehr → Daten sichern** lädt „Vollständige Sicherung herunterladen“ eine ZIP-Datei herunter: `zugtickets.json` (Tickets, Dokumente, Papierkorb) und alle Dateien im Ordner `dateien/`. Die ZIP-Datei ist **nicht verschlüsselt** und lässt sich auch am Computer öffnen.

Unter **Mehr → Daten wiederherstellen** liest „Sicherung (.zip) auswählen“ sie wieder ein. Fehlende Einträge und Dateien werden ergänzt, ältere durch neuere ersetzt, nichts wird gelöscht. Das funktioniert auch mit einem anderen Konto.

## Gutscheine

Unter **Mehr → Gutscheine** lassen sich Gutscheine zentral ablegen: Bezeichnung, Wert, Restwert, Code (mit Kopieren-Knopf), PIN, Ablaufdatum, Herkunft, Foto/PDF und Notiz. Eingelöste und abgelaufene Gutscheine landen im Archiv. 30 Tage vor Ablauf erscheint eine Erinnerung. Gutscheine werden wie Dokumente gespeichert (Tabelle `documents`, `kind: 'voucher'`) – also verschlüsselt, abgeglichen, in der ZIP-Sicherung enthalten und mit Papierkorb.
