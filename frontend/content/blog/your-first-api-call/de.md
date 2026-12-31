# Dein erstes eigenes Knöpfchen
Ein Schlüssel, eine Zeile Text, und dein Computer überspringt ein Lied. Programmieren musst du dafür noch gar nicht können.

Irgendwann kommt der Moment, in dem man einen großen roten Knopf auf dem Schreibtisch haben will, der das Lied überspringt. Niemand braucht ihn. Alle wollen ihn. Mit [Pro](/pricing) geht das, denn dazu gehört die [API](/glossary#api), eine Tür für eigene Programme.

## 1. Den Schlüssel holen

Im [Control Panel](/control-panel) unter „API-Schlüssel“ drückst du auf „Schlüssel erstellen“. Gib ihm einen Namen, etwa „Roter Knopf“, und erlaub ihm, die Warteschlange zu lesen und zu ändern. Er wird nur ein einziges Mal gezeigt, also gleich kopieren.

Behandle ihn wie einen Hausschlüssel. Er gehört in dein Programm auf deinem Rechner, niemals in eine Website, die andere öffnen können.

## 2. Die erste Anfrage

Öffne ein Terminal, das schwarze Fenster, vor dem alle Angst haben. Setz deinen Schlüssel ein und schick das ab:

```text
curl "https://vectobeat.uplytech.de/api/v1/queue" \
  -H "Authorization: Bearer DEIN_SCHLUESSEL"
```

Zurück kommt ein Text mit dem laufenden Lied und allem, was wartet. Herzlichen Glückwunsch, du hast gerade eine API benutzt.

## 3. Jetzt mit Wirkung

Sorg dafür, dass Musik läuft, und dann:

```text
curl -X POST "https://vectobeat.uplytech.de/api/v1/player/skip" \
  -H "Authorization: Bearer DEIN_SCHLUESSEL"
```

Im Sprachkanal beginnt das nächste Lied. Falls jemand fragt, wer das war: Du.

![Der Player nimmt die Anfrage an](shot:player)

## 4. Daraus wird ein Knopf

Zwei fertige Vorlagen liegen im Control Panel unter „Verbindungen“ zum Kopieren.

| Gerät | Was es dann kann |
| --- | --- |
| Stream Deck | Pro Taste eine Aktion, etwa Pause oder Überspringen. Dafür brauchst du das Plugin „Web Requests“. |
| Home Assistant | Kennt das laufende Lied und kann anhalten, zum Beispiel wenn es an der Tür klingelt |

Die zweite Zeile ist ernst gemeint. Es klingelt, die Musik hält an, du hörst den Paketboten. So fühlt sich Zukunft an.

## Wenn etwas zurückkommt, das nach Ärger aussieht

- **401:** Der Schlüssel stimmt nicht. Meist fehlt beim Kopieren das letzte Zeichen.
- **403:** Der Server hat kein Pro, oder der Schlüssel darf das nicht.
- **409:** Alles richtig, nur läuft gerade keine Musik.

Hundert Anfragen pro Minute sind erlaubt. Mit dem Finger auf einem roten Knopf schaffst du das nicht, wir haben nachgerechnet. Alle Möglichkeiten stehen auf der [Seite für Entwickler](/developer).
