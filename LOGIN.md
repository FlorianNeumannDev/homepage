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
