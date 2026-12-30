# Quizliga über vier Wochen
Aus einem Quiz von fünf Minuten wird ein Wettbewerb, bei dem Leute ihren Kalender freihalten. Mit Tabelle, Themen und einem Finale.

Ein einzelnes Musikquiz ist nach fünf Minuten vorbei. Jemand gewinnt, jemand murmelt etwas von Pech, und am nächsten Tag weiß es keiner mehr. Eine Liga ändert das. Plötzlich hat ein dritter Platz am Mittwoch Folgen für den Freitag in zwei Wochen.

Du brauchst dafür keinen Plan und keine Technik außer dem Bot. Was du brauchst, ist jemand, der mitschreibt. Der Bot merkt sich die Punkte nämlich nur bis zum Ende eines Quiz. Danach hat er alles vergessen, und das meinen wir wörtlich.

![Eine Quizfrage mit vier Titeln](shot:quiz)

## Der Rahmen

Vier Wochen, ein fester Abend, jedes Mal ungefähr eine halbe Stunde. Mehr nicht. Ligen scheitern daran, dass sie zu viel wollen.

An jedem Spieltag gibt es drei Quizrunden hintereinander, jede mit zehn Liedern. Eine davon dauert gut vier Minuten. Mit Pausen, Jubel und Einsprüchen kommst du auf die halbe Stunde.

```command
/quiz start mood:party rounds:10
```

Vier bis zwölf Leute sind eine gute Größe. Die Rangliste am Ende einer Runde zeigt zehn Plätze. Wer dahinter liegt, möchte vermutlich ohnehin nicht genannt werden.

## Punkte für die Tabelle

Die Punkte aus dem Quiz selbst eignen sich schlecht für eine Liga. Wer einmal einen Glückstag hat, wäre uneinholbar. Rechne deshalb um: Es zählt nur der Platz.

| Platz in der Runde | Punkte für die Liga |
| --- | --- |
| 1 | 5 |
| 2 | 3 |
| 3 | 2 |
| Alle anderen, die mitspielen | 1 |

So lohnt es sich, bis zum Schluss dabeizubleiben, und auch wer nie gewinnt, sammelt etwas. Bei Gleichstand bekommen beide die höhere Punktzahl. Das spart Diskussionen, und Diskussionen sind der natürliche Feind einer halben Stunde.

Und streicht am Ende jedem den schlechtesten Spieltag. Dann darf man einmal krank sein.

## Der Kalender

Jede Woche hat ein Thema. Der Bot kennt vier Stimmungen, und die reichen genau für vier Wochen mit steigender Gemeinheit.

| Woche | Thema | Schwierigkeit |
| --- | --- | --- |
| 1 | Party | Zum Warmwerden, das meiste kennt jeder |
| 2 | Chill | Schon fieser, vieles klingt ähnlich |
| 3 | Gaming | Elektronisch, wenig Gesang, viel Raten |
| 4 | Finale | Von allem etwas |

Wollt ihr es richtig schwer, spielt eine Runde mit „Focus“. Dort laufen überwiegend Stücke ohne Gesang. Einen ruhigen Klavierbeat von einem anderen ruhigen Klavierbeat zu unterscheiden, gelingt nur Leuten mit sehr viel Freizeit.

```command
/quiz start mood:focus rounds:10
```

![Der Totenkopf mit Fragezeichen und Buzzer](scene:quiz)

## Der Ablauf eines Spieltags

**Zehn Minuten vorher** erinnerst du im Chat an das Thema und an den Stand der Tabelle. Nichts lockt Leute so sicher an wie der Hinweis, dass sie gerade überholt wurden.

**Zum Start** gehen alle in den Sprachkanal. Einer tippt den Befehl, am besten jede Woche derselbe. Dann ist auch gleich klar, bei wem man sich über die Liedauswahl beschweren darf, obwohl er nichts dafür kann.

**Nach jeder Runde** machst du ein Bildschirmfoto von der Rangliste. Sie steht als Nachricht im Chat, aber Nachrichten rutschen nach oben, und beim dritten Mal findet sie keiner wieder.

**Zwischen den Runden** läuft eure eigene Musik weiter, und zwar an der Stelle, an der das Quiz sie unterbrochen hat. Zwei Lieder Pause genügen.

**Am Ende** schreibst du die neue Tabelle in den Chat und pinnst sie an. Handgeschrieben sieht sie so aus, hier mit ausgedachten Namen:

```text
Quizliga, nach Woche 2

1. Ohrwurm        24
2. B-Seite        19
3. Refrainkenner  14
4. Taktgefühl      9
```

Lasst die Leute sich ruhig Künstlernamen geben. „B-Seite hat gerade Ohrwurm geschlagen“ klingt nach einem Ereignis.

## Regeln, die vorher feststehen sollten

1. Die erste Antwort zählt, umentscheiden geht nicht. Das macht der Bot von selbst.
2. Keine Programme zur Liederkennung. Prüfen kann das keiner, also ist es Ehrensache.
3. Wer zu spät kommt, steigt in der nächsten Runde ein.
4. Vorsagen im Sprachkanal kostet einen Punkt. Lautes Stöhnen ist erlaubt.
5. Fällt das Internet aus, gilt die Runde trotzdem. Hart, aber einfach.

> **Totenkopf:** Bei Regel vier hätte ich eine Frage. Zählt Klappern?

## Das Finale

In der vierten Woche geht es um alles, also sorgst du dafür, dass bis zum Ende etwas passieren kann. Verdopple die Punkte. Wer mit vier Punkten Rückstand anreist, hat damit noch eine echte Chance.

Drei Runden: die erste mit Party, die zweite mit Chill, und die dritte wird etwas Besonderes. Habt ihr [Starter](/pricing), dann baut dafür eine eigene Playlist. Jeder reicht vorher heimlich drei Lieder ein, einer sammelt sie und speichert sie unter einem unverdächtigen Namen.

```command
/quiz start playlist:finale rounds:15
```

Jetzt kennt jeder ein paar der Lieder ganz genau, nämlich die eigenen. Der Reiz liegt darin, an der Auswahl der anderen zu erkennen, wer hier heimlich Schlager hört. Ohne Plan nehmt ihr für die letzte Runde noch einmal „Party“ mit fünfzehn Liedern. Das wird auch laut.

Legt fest, was bei Gleichstand an der Spitze passiert. Vorschlag: eine Runde mit drei Liedern, nur die beiden, alle anderen schweigen und schauen zu.

```command
/quiz start rounds:3
```

## Der Preis

Geld verdirbt die Stimmung. Diese Preise kosten nichts und werden trotzdem ernst genommen:

- Eine Rolle auf dem Server mit eigener Farbe, bis zur nächsten Liga.
- Das Recht, einen Monat lang die Startlautstärke zu bestimmen.
- Ein Lied, das bei jedem Betreten gelobt werden muss.

Der letzte Platz bekommt ebenfalls etwas. Er sucht das Thema der ersten Woche in der nächsten Liga aus. Dadurch steigt niemand aus, wenn es schlecht läuft, denn ganz unten ist es plötzlich interessant.

![Der Verlauf nach einem Spieltag](shot:history)

## Danach

Lasst einen Monat Pause. Eine Liga ohne Ende wird zur Pflicht, und Pflicht ist das Gegenteil von Quiz. In der Zwischenzeit könnt ihr im Verlauf nachsehen, welche Musik zwischen den Runden lief, und Lieder für die nächste Finalplaylist sammeln.

Mehr zu Regeln und Einstellungen steht kurz auf der [Seite zum Musikquiz](/features/quiz). Und wer jetzt denkt, vier Wochen seien viel Aufwand für eine Rolle mit eigener Farbe: Warte, bis du auf Platz zwei stehst.
