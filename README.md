# homepage

Statische Seite mit verschlüsseltem Inhalt.

- `index.html` – Anmeldeseite. Der eigentliche Inhalt liegt verschlüsselt in `vault.json`
  (AES-256-GCM, Schlüssel je Benutzer über PBKDF2-SHA256) und wird erst im Browser entschlüsselt.
- `tools/build-vault.mjs` – erzeugt `vault.json` aus lokalen, nicht versionierten Dateien.
- `tools/sync.js` – Abgleich mit dem Backend; wird beim Bauen verschlüsselt eingebettet.

## `hema/`

Eigenständige Web-App (Trainings-Tagebuch). Enthält nur Programmcode, keine Daten.
Ausnahme von der Regel unten: `hema/config.js` nennt die Backend-Adresse und den **öffentlichen** Browser-Schlüssel.
Der ist dafür gedacht, die Daten schützen Login und Zugriffsregeln in der Datenbank.

`hema-test/` ist dieselbe App in der jeweils nächsten Version zum Ausprobieren. Es gelten dieselben Regeln.

## `stuff/`

Eigenständige Web-App (Inventar- und Verkaufsliste). Enthält nur Programmcode, keine Daten.
Für `stuff/config.js` gilt dieselbe Ausnahme wie für `hema/config.js`.

## Regel für dieses Repo

Das Repo ist öffentlich. Hier landet **nichts** im Klartext, was privat ist:
keine Inhalte, keine Zugangsdaten, keine Benutzernamen, keine Backend-Adressen oder Schlüssel,
keine Notizen zum Betrieb. All das liegt nur lokal im Ordner `private/` (per `.gitignore` ausgeschlossen)
und gelangt höchstens verschlüsselt in `vault.json`.
