# homepage

Öffentliche Seiten von florianneumann.dev.

- `index.html`: schlichte Startseite mit Links zu den Apps. Ohne Skripte, ohne Daten.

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
keine Inhalte, keine Zugangsdaten, keine Benutzernamen, keine geheimen Schlüssel, keine Notizen zum Betrieb.
