# Woher der Liedtext weiß, wann er dran ist
Hinter mitlaufenden Texten steckt eine simple Datei, die jeder schreiben kann. Und eine halbe Sekunde Schummelei.

Zeile für Zeile, genau im richtigen Moment. Man könnte meinen, der Computer hört zu. Tut er nicht. Er liest ab, was jemand vorher mit der Stoppuhr aufgeschrieben hat.

![Der Totenkopf vor einer riesigen Uhr](scene:clock)

Das Format dafür heißt LRC und ist fast schon rührend einfach. Vor jeder Zeile steht in eckigen Klammern, bei welcher Minute und Sekunde sie beginnt. So sähe das bei einem Lied aus, das wir uns gerade ausgedacht haben:

```text
[00:12.40] Der Kaffee ist kalt und der Bus ist weg
[00:16.85] Ich hab meinen Schirm im Regen versteckt
[00:21.10] Und trotzdem ist heute ein guter Tag
```

Mehr ist nicht drin. Ein Programm schaut auf die Uhr des Lieds, sucht die letzte Zeile, deren Zeit schon vorbei ist, und zeigt sie groß an.

## Wer schreibt das auf?

Leute, die ein Lied mögen. Unser Bot holt sich die Texte bei LRCLIB, einer offenen Sammlung. Hat dort jemand zu einem Lied Zeiten eingetragen, läuft der Text mit. Fehlen sie, sagt der Bot das, statt etwas zu raten.

```command
/karaoke
```

![Mitlaufender Text im Chat](shot:karaoke)

## Warum er manchmal danebenliegt

Die Zeiten gelten für genau eine Aufnahme. Im Musikvideo klingelt erst jemand an der Tür, bevor die Band anfängt, und schon hinkt jede Zeile um zwanzig Sekunden. Abhilfe schafft die Fassung vom Album. Der Bot vergleicht beim Suchen auch die Länge des Lieds, das verhindert die gröbsten Verwechslungen.

## Die Schummelei

Kommt eine Zeile genau dann, wenn sie gesungen wird, bist du zu spät. Du musst sie ja noch lesen. Deshalb erscheint sie eine halbe Sekunde früher. Probier es aus und achte darauf: Es fühlt sich pünktlich an, obwohl es zu früh ist.

Im Chat gibt es noch eine Grenze. Discord erlaubt nicht beliebig viele Änderungen an einer Nachricht, der Bot wartet darum mindestens zwei Sekunden bis zur nächsten. Bei schnellem Rap überspringt er deshalb Zeilen. In der Partyansicht im Browser gilt das nicht, dort kommt jede mit.
