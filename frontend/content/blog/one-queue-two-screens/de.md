# Eine Warteschlange, zwei Bildschirme
Du ziehst im Browser ein Lied nach oben, und in Discord steht es schon richtig. Wie das geht, und was passiert, wenn zwei gleichzeitig ziehen.

Eine Warteschlange, die an zwei Orten zu sehen ist, klingt nach einer Kleinigkeit. Dann fällt dir ein, dass fünf Leute gleichzeitig daran herumdrücken, zwei in Discord, drei im Browser, und dass sie nebenbei von selbst kürzer wird, weil ja Musik läuft. Ein Blick hinter die Kulissen.

## Einer hat recht

Die erste Entscheidung ist die wichtigste: Es gibt genau eine echte Warteschlange, und die liegt beim Bot. Alles andere sind Bilder davon. Die Nachricht in Discord ist ein Bild, das [Control Panel](/control-panel) ist eins, die Partyansicht auf dem Fernseher auch.

Das klingt selbstverständlich, ist es aber nicht. Man könnte auch im Browser eine Liste führen und beide abgleichen. Dann braucht man Regeln dafür, wer bei Streit gewinnt, und irgendwann gewinnt der Falsche. Mit nur einem Original gibt es keinen Streit. Es gibt höchstens ein Bild, das ein wenig alt ist.

Die Frage lautet also nur noch, wie man Bilder frisch hält.

## Weg eins: fragen

Solange du das Panel offen hast, fragt es den Bot alle drei Sekunden: Was läuft, an welcher Stelle, was kommt? Liegt der Tab im Hintergrund, hört es damit auf, und sobald du zurückkommst, fragt es sofort.

Drei Sekunden sind für Musik ziemlich gut. Für einen Fortschrittsbalken wären sie furchtbar, denn er würde ruckeln wie ein alter Aufzug. Deshalb zählt die Seite zwischen zwei Antworten selbst weiter. Sie weiß ja, dass das Lied läuft und wie lang es ist. Kommt die nächste Antwort, rückt sie den Balken zurecht, meist um so wenig, dass du es nicht siehst.

## Weg zwei: gerufen werden

Ab dem Starter-Plan muss das Panel nicht bis zu seiner nächsten Frage warten. Es hält eine Leitung offen, und der Bot meldet sich in dem Moment, in dem sich etwas ändert. Technisch läuft das über Socket.IO. Für dich heißt es, dass ein Lied, das jemand in Discord hinzufügt, fast im selben Augenblick auch im Browser steht.

Ein Detail daran: Die Meldung selbst wird gar nicht angezeigt. Sie ist nur ein Klopfen an der Tür. Danach fragt die Seite den Bot, wie es wirklich steht. So kann eine verspätete Meldung nie etwas Altes auf den Bildschirm bringen.

![Der Player im Control Panel](shot:player)

## Drücken und nicht warten

Klickst du auf Pause, soll die Platte jetzt anhalten und nicht erst, wenn die Bestätigung da ist. Also tut die Seite so, als hätte es geklappt, und schickt den Wunsch gleichzeitig los. In fast allen Fällen stimmt das. Lehnt der Bot ab, zum Beispiel weil auf eurem Server nur DJs überspringen dürfen, springt die Anzeige zurück, und unten erscheint ein Satz, der erklärt warum.

Dabei gibt es eine kleine Falle. Angenommen, die Seite hat gerade gefragt, was läuft, und eine Zehntelsekunde später drückst du auf Pause. Dann kommt eine Antwort an, in der noch „läuft“ steht. Würde sie gezeigt, spränge der Knopf kurz zurück und gleich wieder vor. Deshalb merkt sich die Seite, ob seit ihrer Frage jemand gedrückt hat. Wenn ja, wirft sie die Antwort weg und fragt neu.

## Wenn zwei gleichzeitig ziehen

Jetzt der schwierige Fall. Du willst Lied Nummer vier löschen. Während du zielst, endet das laufende Lied. Alle rücken auf, und Nummer vier ist plötzlich ein anderes.

Eine einfache Lösung wäre, dem Bot zu sagen: lösch Platz vier. Das wäre das falsche Lied. Darum schickt der Browser immer beides mit, den Platz und den Titel, den er dort gesehen hat. Passen sie nicht zusammen, tut der Bot nichts und antwortet:

„Die Warteschlange hat sich inzwischen geändert. Jetzt ist sie wieder aktuell.“

Beim zweiten Versuch triffst du das richtige. Uns ist ein Klick mehr lieber als ein verschwundenes Lieblingslied.

| Was passiert | Was die Seite tut |
| --- | --- |
| Du drückst, der Bot sagt Ja | Bleibt so, wie es schon aussieht |
| Du drückst, der Bot sagt Nein | Springt zurück und sagt warum |
| Jemand anders war schneller | Zeigt den neuen Stand, du entscheidest noch einmal |
| Der Bot antwortet nicht | Zeigt den letzten Stand und fragt alle zehn Sekunden |

## Rückgängig

Leerst du aus Versehen die Warteschlange, steht unten acht Sekunden lang „Rückgängig“. Der Bot merkt sich dafür, wie sie vorher aussah. Aber er stellt nicht stumpf das alte Bild wieder her, denn in der Zwischenzeit kann etwas passiert sein. Was seitdem gelaufen ist, bleibt weg. Was jemand in diesen Sekunden neu hinzugefügt hat, bleibt drin.

> **Totenkopf:** Rückgängig hätte ich auch gern gehabt. Bei mir waren es mehr als acht Sekunden.

## Wenn der Bot verschwindet

Startet er neu, sind die Bilder für einen Moment ohne Original. Das Panel zeigt dann den letzten Stand, den es kannte, und schreibt dazu, von wann er ist. Der Totenkopf schläft so lange.

Der Bot selbst hat sich währenddessen eine Notiz hinterlassen. Alle zehn Sekunden schreibt er auf, was läuft, wo es steht und was wartet. Nach dem Neustart liest er sie und macht weiter. Für dich sieht das aus wie eine kurze Pause.

## Ausprobieren, am besten zu zweit

Öffne den Player im Browser und Discord daneben. Dann schickt einer den Befehl ab, und der andere schaut zu, wie die Liste sich bewegt:

```command
/move 5 1
```

Zieh danach im Browser ein Lied und sieh dir in Discord die Nachricht mit den nächsten drei an. Sie wird nach jeder Änderung angepasst, aber höchstens alle zwei Sekunden, weil Discord bei zu vielen Änderungen bremst.

![Das Control Panel am Handy](shot:phone)

Noch ein Bild mehr? Schalt unter „Rechte und DJs“ die Seite für Mitglieder ein. Dann sehen auch alle anderen auf dem Server, was kommt, ohne dass jemand einen Zugang zum Panel braucht.

![Die Seite für Mitglieder](shot:member)

Wer selbst ein Bild bauen möchte, etwa eine Anzeige am Schreibtisch, bekommt dieselben Daten über unsere Schnittstelle. Sie gehört zu Pro und ist [für Entwickler](/developer) mit Beispielen beschrieben.
