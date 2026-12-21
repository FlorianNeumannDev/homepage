# Privater Login (Entrümpel-Kassabuch)

- `index.html` – leere Startseite, nur Login-Formular.
- `vault.json` – die Entrümpel-Seite, AES-256-GCM-verschlüsselt. Ohne Passwort nicht lesbar.
- Schlüssel pro Benutzer: PBKDF2-SHA256 (600.000 Runden) aus Benutzername + Passwort.
- `private/` (nicht im Repo!): Klartext-Seite + `users.json` mit Zugangsdaten.

## Passwort ändern / Benutzer hinzufügen / Seite aktualisieren
1. `private/users.json` bearbeiten (Passwort mind. 14 Zeichen, besser 20+ zufällig).
2. Neue Version der Seite ggf. nach `private/entruempeln-willhaben.html` kopieren.
3. `node tools/build-vault.mjs`
4. `vault.json` committen und pushen. Alle müssen sich danach neu anmelden.

## Gemeinsame Liste (Supabase)
- Die Verbindungsdaten stehen in `private/supabase.json` und landen nur verschlüsselt in `vault.json`.
- Die Supabase-Konten heißen `<benutzername>@login.florianneumann.dev` und haben dasselbe Passwort wie der Login.
- Wer sich anmelden darf, steht in der Tabelle `private.members`. Andere Registrierungen werden blockiert.
- Wenn du ein Passwort änderst, musst du es auch in Supabase ändern (Dashboard → Authentication → Users).

## Fotos & Videos
- Fotos werden am Gerät auf max. 2048 px (JPG) verkleinert, Videos bleiben unverändert (max. 50 MB pro Datei).
- Gespeichert im privaten Supabase-Speicher `media` (nur für die Konten in `private.members`). Gratis-Plan: 1 GB gesamt.
- Ohne Netz werden Fotos/Videos am Gerät zwischengespeichert und später automatisch hochgeladen.
