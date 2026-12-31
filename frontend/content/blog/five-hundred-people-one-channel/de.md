# Viele Leute, ein Sprachkanal
Bei zwanzig Leuten regelt sich Musik von selbst. Ab hundert brauchst du einen Plan. Hier ist einer, von der Woche davor bis zum Aufräumen.

Große Abende gehen selten an der Musik kaputt. Sie gehen daran kaputt, dass achtzig Leute gleichzeitig dasselbe dürfen. Der Aufwand steckt deshalb fast ganz in der Vorbereitung. Am Abend selbst solltest du möglichst wenig zu tun haben, denn du wirst andauernd angeschrieben.

![Der Totenkopf hinter zwei Plattentellern](scene:mixer)

## Eine Woche vorher: Wer sitzt am Pult?

Such dir zwei bis drei Leute und verteil Aufgaben, statt alle alles machen zu lassen.

| Rolle | Tut | Braucht |
| --- | --- | --- |
| Musik | Wünsche sichten, Reihenfolge bauen | DJ-Rolle |
| Tür | Leute stumm schalten, Fragen beantworten | Eure übliche Mod-Rolle |
| Reserve | Weiß alles, tut nichts, springt ein | DJ-Rolle |

Für das Musikteam gibt es zwei Wege. Die DJ-Rolle gilt in Discord. Zusätzlich kannst du Leute per Link in dein Team im [Control Panel](/control-panel) holen, bis zu 25. Sie sehen dann Player, Playlists und Verlauf, aber weder Einstellungen noch Rechnung, und bekommen dafür keine zusätzlichen Rechte auf Discord.

```command
/dj add-role
```

## Drei Tage vorher: Wer darf was?

Das ist die wichtigste Entscheidung. Unter „Rechte und DJs“ stehen drei Fragen, und du beantwortest jede einzeln.

- **Lieder hinzufügen:** Bei bis zu fünfzig Leuten „Alle“. Darüber lieber „Abstimmung“ oder „DJs“, sonst wächst die Warteschlange schneller, als sie läuft.
- **Lieder überspringen:** „DJs“. Bei einer Abstimmung müsste mehr als die Hälfte der Zuhörer drücken, und bei zweihundert passiert das nie.
- **Warteschlange sortieren:** „DJs“, ohne Diskussion.

Wünsche sollen trotzdem ankommen. Dafür gibt es die Seite für Mitglieder. Dort sieht jeder, der auf eurem Server ist, was läuft und was kommt, und kann sich etwas wünschen oder für Vorschläge stimmen. Du schaltest sie in derselben Ansicht ein und pinnst den Link an.

![Die Seite für Mitglieder](shot:member)

## Zwei Tage vorher: Grenzen

Unter „Klang und Warteschlange“ stellst du ein paar Zahlen ein. Diese Werte sind ein Anfang, keine Vorschrift:

| Einstellung | Bei etwa 100 Leuten | Warum |
| --- | --- | --- |
| Längstes Lied | 6 Minuten | Kein Einzelner belegt den Abend |
| Lieder pro Person | 2 | Mehr Leute kommen dran |
| Abwechseln | An | Reihum statt nach Tippgeschwindigkeit |
| Längste Warteschlange | 100 | Bei vier Minuten pro Lied sind das über sechs Stunden |

Hundert Lieder passen in den kostenlosen Plan. Mehr brauchst du an einem Abend kaum. Trag außerdem auf die Sperrliste ein, was bei euch schon einmal für Ärger gesorgt hat. Titel oder Künstler, durch Kommas getrennt.

## Ein Tag vorher: Generalprobe

Klingt übertrieben, dauert zehn Minuten. Geh mit zwei anderen in den echten Kanal und spiel den Ablauf durch.

1. Kommt der Bot herein, und hört man ihn?
2. Kann jemand ohne DJ-Rolle überspringen? Er sollte es nicht können.
3. Klappt ein Wunsch über die Seite für Mitglieder?
4. Ist die Lautstärke so, dass eine Ansage darüber verständlich bleibt?

```command
/voiceinfo
```

Dieser Befehl zeigt Verbindung, Rechte und die Zahl der wartenden Lieder auf einen Blick. Heb dir die Ausgabe auf. Falls am Abend etwas hakt, siehst du, was sich geändert hat.

Bau dann eine Startliste von etwa einer Stunde. Am Anfang wünscht sich niemand etwas, und bei großen Runden dauert dieser Moment länger. Nimm Lieder, die viele kennen, und heb dir das Ausgefallene für später auf, wenn die Leute warm sind.

## Der Abend

**Eine halbe Stunde vorher** läuft schon Musik. In einen stillen Kanal schaut man hinein und geht wieder.

**Zu Beginn** kommt eine Ansage, höchstens dreißig Sekunden lang: was heute passiert, wo man sich etwas wünscht, wer hilft. Pausier dafür die Musik, statt gegen sie anzureden. Schreib dieselben drei Sätze danach auch in den Textkanal, denn die Hälfte kommt erst später.

```command
/pause
```

**Danach** hält das Musikteam einen Vorrat von zehn Liedern. Fällt er darunter, legt jemand nach. Steigt er über dreißig, nehmt ihr keine neuen Wünsche an und sagt das auch so.

**Wird es voll,** kann der Bot leiser werden, je mehr Leute da sind. Der Schalter liegt unter „Automatisierung“. Für reine Musikabende, bei denen alle stumm sind, lässt du ihn aus, sonst wird es gerade dann leise, wenn die Stimmung am besten ist.

![Wer was getan hat, im Control Panel](shot:dj)

**Gibt es Streit,** schau nach, bevor du urteilst. Der Bot notiert, welcher DJ wann übersprungen, gestoppt oder gemischt hat.

```command
/dj show
```

## Der Notfallplan

Schreib ihn vorher auf und pinn ihn im Kanal des Teams an. Um halb elf hat niemand Lust, eine Anleitung zu lesen.

- **Es ist plötzlich still.** Erst im Player nachsehen, ob jemand auf Pause gedrückt hat. Das ist es meistens.
- **Der Bot ist weg.** Startet er neu, kommt er von selbst zurück und spielt an derselben Stelle weiter. Gib ihm eine Minute, schau in der Zeit auf die [Statusseite](/status).
- **Es stockt bei allen.** Ändere in Discord unter „Kanal bearbeiten“ die Region.
- **Es stockt bei einem.** Dann liegt es an seiner Verbindung. Freundlich bleiben, denn er hat gerade den schlechteren Abend.
- **Jemand fügt Unsinn ein.** Entfernen, weitermachen, nicht kommentieren. Aufmerksamkeit ist genau das, was er will.

```command
/remove 1
```

Sprich dich mit der Reserve ab, wer im Ernstfall handelt. Einer drückt, die anderen schauen zu. Wenn drei Leute gleichzeitig helfen, überspringen sie gern drei Lieder auf einmal.

## Am Tag danach

Schau in den Verlauf und in die Statistik. Welche Stunde war am vollsten? Welches Lied lief mehrfach? Das sind zwei Sätze für den Rückblick im Ankündigungskanal, und die Leute lesen so etwas gern.

![Statistik des Servers](shot:stats)

Setz danach die strengen Regeln wieder zurück. Was bei zweihundert Leuten vernünftig war, nervt am Dienstag die sieben, die immer da sind. Eine Seite mit einem ähnlichen Ablauf für Streams gibt es unter [Streamer und Creator](/use-cases/creators), und wer regelmäßig in dieser Größe feiert, sollte sich ansehen, was die [größeren Pläne](/pricing) an Arbeit abnehmen.
