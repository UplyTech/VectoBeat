# Vom Fehler zur neuen Version
Ein Lied bricht ab, jemand schreibt es auf, und irgendwann ist es repariert. Was auf dem Weg dazwischen liegt, Station für Station.

Stell dir einen Fehler vor. Du springst mit `/timeshift` an eine Stelle im Lied, und statt dort landet der Bot am Anfang. Genau so einer steht in unserem Changelog, unter den behobenen. Zwischen „komisch, das ging doch“ und dieser einen Zeile liegt eine ziemlich lange Strecke. Wir gehen sie einmal ab.

## Station 1: Jemand sagt Bescheid

Fehler melden sich nicht von allein, jedenfalls nicht die leisen. Stürzt ein Programm ab, bleibt meistens eine Spur. Macht es seelenruhig das Falsche, merkt das nur, wer davorsitzt.

Der kürzeste Weg führt über Discord:

```command
/ticket
```

Die Antwort kommt als Direktnachricht. Im Browser geht dasselbe über den [Support](/support-desk). Vorher lohnt sich ein Blick auf die [Statusseite](/status), denn wenn gerade alles steht, wissen wir es vermutlich schon.

Unser Formular für Fehler stellt vier Fragen, die du auch in einem Ticket beantworten kannst:

1. Was ist passiert?
2. Was hast du davor getan, Schritt für Schritt?
3. Was hättest du erwartet?
4. Hat es früher einmal funktioniert?

Die zweite ist die wichtigste. Ein Fehler, den man bei sich nachmachen kann, ist schon halb gefangen. Die vierte spart Zeit: Ging es letzte Woche noch, sucht man in den Änderungen seit letzter Woche.

![Der Totenkopf mit Post](scene:mail)

## Station 2: Wie schlimm ist es?

Nicht jeder Fehler darf sich vordrängeln. Wir unterscheiden vier Stufen.

| Stufe | Beispiel |
| --- | --- |
| Kritisch | Nichts geht mehr, oder Daten sind in Gefahr |
| Hoch | Eine wichtige Funktion fällt auf vielen Servern aus |
| Mittel | Es geht, aber falsch oder holprig |
| Niedrig | Ein Tippfehler, ein schiefer Knopf |

Der Sprung an den Anfang des Lieds wäre wohl ein Fall für „Mittel“. Musik kommt ja, nur eben die falsche Stelle. Ärgerlich bleibt es trotzdem, besonders bei langen Intros.

## Station 3: Nachmachen

Jetzt wird der Fehler absichtlich ausgelöst. Klappt das nicht, wird nachgefragt. Vielleicht hängt es am Plan, an einer Einstellung oder an der Quelle, aus der das Lied kam.

Für einige Abläufe gibt es ein Skript, das ohne echte Musik auskommt. Es legt zwei erfundene Lieder in eine Warteschlange, startet das erste, überspringt es und schaut nach, ob danach wirklich das zweite dran ist. Das dauert Sekunden und macht keine Nachbarn wach.

Ein Vorteil dabei: So ein Ablauf lässt sich hundertmal genau gleich wiederholen. Menschen können das nicht, die tippen beim dritten Mal etwas anderes.

## Station 4: Reparieren und absichern

Oft ist die eigentliche Reparatur kurz. Eine Zahl war in Sekunden gemeint und wurde als Millisekunden gelesen, so etwas. Länger dauert die Frage, ob die Änderung woanders etwas umwirft.

Deshalb gehört zu einer guten Reparatur ein Test. Das ist ein kleines Programm, das genau die kaputte Stelle prüft. Vor der Reparatur muss es durchfallen, danach bestehen. Von da an läuft es bei jeder Änderung mit, und derselbe Fehler kommt nicht heimlich durch die Hintertür zurück.

![Der Totenkopf in der Werkstatt](scene:workshop)

## Station 5: Die Prüfungen

Nun schaut ein Rechner nach. Website und Bot werden getrennt untersucht, weil sie in verschiedenen Sprachen geschrieben sind.

**Website und Control Panel:** Ist der Code sauber? Passen die Typen zusammen? Bestehen die Tests? Lässt sich alles zu einer fertigen Seite bauen?

**Bot:** Lassen sich alle Dateien übersetzen, und bestehen die Tests?

Sind beide Seiten grün, werden daraus zwei Container gebaut. Ein Container ist ein Paket, in dem das Programm samt allem steckt, was es zum Laufen braucht. Beim Bot folgt noch eine Kontrolle, ob die Datei mit den Plänen im Paket liegt. Fehlte sie, hielte er jeden Server für einen Free-Server.

Daneben laufen Prüfungen, die mit deinem Fehler nichts zu tun haben. Eine sucht nach versehentlich gespeicherten Passwörtern. Zwei andere vergleichen die fremden Bausteine, die wir benutzen, mit Listen bekannter Schwachstellen. Das passiert auch jeden Montag früh, denn eine Schwachstelle kann bekannt werden, ohne dass sich bei uns ein Buchstabe geändert hat.

## Station 6: Eine Version bekommt ihren Namen

Repariert ist noch nicht veröffentlicht. Dafür bekommt ein bestimmter Stand des Codes ein Etikett mit einer Nummer, zum Beispiel `v2.4.0`. Die drei Zahlen haben eine Bedeutung:

- Die letzte steigt bei Reparaturen.
- Die mittlere steigt, wenn etwas Neues dazukommt.
- Die erste steigt, wenn etwas Altes nicht mehr so funktioniert wie bisher.

Das Etikett löst den nächsten Ablauf aus. Zuerst wird nachgesehen, ob der Stand überhaupt aus dem Hauptzweig stammt. Etwas Halbfertiges von der Seite kommt nicht durch. Danach laufen alle Prüfungen aus Station 5 noch einmal, und erst dann werden die Pakete gebaut.

## Station 7: Das Siegel

Woher weißt du, dass ein Paket wirklich von uns kommt und unterwegs niemand daran gebastelt hat? Früher drückte man Wachs auf den Brief. Heute macht man das mit Mathematik.

Aus jeder Datei wird eine Prüfsumme berechnet, eine Art Fingerabdruck. Ändert sich ein einziges Zeichen, sieht er völlig anders aus. Diese Fingerabdrücke werden mit einem geheimen Schlüssel unterschrieben. Den passenden öffentlichen Schlüssel legen wir dem Projekt bei, und mit ihm lässt sich die Unterschrift prüfen, aber nicht fälschen.

Dazu kommt ein Herkunftszettel. Er hält fest, aus welchem Stand des Codes das Paket entstanden ist und bei welchem Lauf.

Fehlt der geheime Schlüssel, bricht der Ablauf ab. Eine Version ohne Siegel gibt es also nicht, auch nicht ausnahmsweise am Freitagabend.

> **Totenkopf:** Für meine Echtheit bürgt niemand. Bei mir muss man klopfen.

## Station 8: Umschalten

Auf den Server kommt die neue Version nicht von selbst. Diesen Schritt startet ein Mensch von Hand.

Vorher werden die alten Pakete beiseitegelegt. Dann starten die neuen, und der Ablauf wartet, bis Bot und Website sich gesund melden. Gelingt das nicht innerhalb von sieben Minuten, werden die alten wieder eingesetzt. Lieber noch einen Tag mit einem bekannten Fehler als eine Nacht mit einem unbekannten.

Vielleicht hörst du in diesem Moment gerade Musik. Der Bot merkt sich Lied, Stelle und Warteschlange, bevor er geht. Ist er innerhalb von 15 Minuten zurück und noch jemand im Kanal, spielt er dort weiter. Ob er gerade erst aufgestanden ist, verrät dir dieser Befehl:

```command
/uptime
```

![Der Player nach der Rückkehr](shot:player)

## Station 9: Eine Zeile im Changelog

Am Ende steht ein Satz. „`/timeshift` springt an die angegebene Stelle statt an den Anfang.“ Mehr sieht man von der ganzen Strecke nicht, und so soll es sein. Die Liste aller Versionen findest du auf der Seite [Changelog](/changelog).

Wie lange das alles dauert, lässt sich nicht allgemein sagen. Die Prüfungen sind eine Sache von Minuten. Das Nachmachen kann einen Abend verschlingen, wenn in der Meldung nur „geht nicht“ steht.

Hast du also gerade etwas entdeckt, schreib die letzten drei Dinge auf, die du getan hast, solange du sie noch weißt. Die Uhrzeit dazu hilft ebenfalls. Damit bekommt der Fehler an Station 3 nur wenig Zeit, sich zu verstecken.
