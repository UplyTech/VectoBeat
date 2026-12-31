# Spieleabend mit Musik, von der Lobby bis zum letzten Match
Musik zwischen den Runden, Ruhe wenn es eng wird. Ein Ablauf für vier bis zehn Leute, mit allen Befehlen.

Letzte Runde, eins gegen drei, jemand flüstert „hinter dir“, und in diesem Moment setzt der Refrain ein. Danach rufen alle „mach das aus“, und die Musik ist für den Rest des Abends tot. Dagegen hilft, die Lautstärke vorher zu klären. Damit fangen wir an.

![Der Totenkopf auf dem Sofa, Popcorn in Reichweite](scene:sofa)

## Vor dem Abend: zwei Minuten Vorarbeit

Setz einen Startwert, über den man hinwegreden kann. Der gilt ab dann bei jedem Treffen.

```command
/profile set-volume 40
```

Dann klär, wer am Regler sitzt. Bei vier Leuten muss niemand etwas regeln. Bei zehn sieht es anders aus, weil immer jemand gerade tot ist und Zeit für Unsinn hat. Eine DJ-Rolle für eure Stammbesetzung löst das, sie dürfen dann überspringen und leiser drehen, alle anderen fügen einfach Lieder hinzu.

```command
/dj add-role
```

Dann noch ein Blick auf die Mikrofone. Wer die Musik über Boxen hört, schickt sie ein zweites Mal in den Kanal. Kopfhörer lösen das. Push-to-Talk hilft auch, dann ist das Mikrofon nur offen, solange jemand die Taste hält.

## 19:45, die Lobby

Die Ersten trudeln ein. Einer lädt noch ein Update, und natürlich hat das 40 Gigabyte. Jetzt darf Musik im Vordergrund stehen.

```command
/mood gaming
```

Der Bot mischt dann Elektro, Drum and Bass, instrumentalen Synthwave und Orchestermusik mit großen Trommeln. Fast alles davon kommt ohne Gesang aus, und das ist kein Zufall. Text im Lied und Text im Kopfhörer kommen sich in die Quere.

## 20:15, die erste Runde

Ein Befehl vor dem Start, und die Musik rutscht nach hinten.

```command
/volume 25
```

Klingt sehr leise, soll es auch sein. Du hörst sie in den ruhigen Momenten, und sobald jemand spricht, ist sie weg.

Will einer gar nichts hören und der Nächste es doppelt so laut, dann lasst den gemeinsamen Wert stehen. Jeder stellt sich den Bot selbst ein: Rechtsklick auf seinen Namen im Sprachkanal, Regler schieben. Das ändert nur die eigenen Ohren.

## Welche Musik zu welchem Spiel?

Kein Gesetz, aber ein Anfang, falls ihr eigene Listen baut.

| Spiel | Passt gut | Eher nicht |
| --- | --- | --- |
| Shooter mit Schritten und Ansagen | Ruhige Flächen, sehr leise, oder gar nichts | Alles mit Hi-Hats, die klingen wie Schritte |
| Rennspiele | Drum and Bass, Synthwave, Eurobeat | Balladen |
| Aufbauspiele | Lo-Fi, Jazz, Filmmusik | Harte Wechsel alle zwei Minuten |
| Partyspiele auf dem Sofa | Disco, House, Neunziger | Traurige Lieder nach dem Verlieren |
| Horror | Gar nichts | Alles |

Beim Horror meinen wir das ernst. Die Entwickler haben sich mit der Stille Mühe gegeben.

## Einmal bauen, jede Woche benutzen

Nach zwei, drei Abenden merkt ihr, welche Lieder immer wiederkommen. Macht daraus eine Liste nur fürs Spielen. Dreißig Stücke reichen für etwa zwei Stunden, und wenn ihr sie wiederholt, fällt das bei leiser Musik niemandem auf.

```command
/loop Queue
```

So fängt nach dem letzten Lied das erste wieder an. Achte beim Sammeln auf eine Sache: gleiche Lautstärke. Ein Stück, das leise anfängt und nach einer Minute explodiert, ist im Match schlimmer als eins, das keinem gefällt.

Speichern könnt ihr die Liste mit [Starter](/pricing). Ohne Plan geht es auch, wenn sie bei einem Musikdienst liegt und ihr jedes Mal den Link hinter `/play` setzt.

## 21:30, die Pause

Nach zwei Stunden sinkt die Laune, meistens bevor es jemand merkt. Macht fünfzehn Minuten Schluss, und zwar alle zusammen. Lautstärke hoch, jeder darf ein Lied wünschen.

```command
/volume 70
```

Wer nicht aufstehen will, spielt eine schnelle Runde Quiz. Fünf Lieder, vier Antworten zur Wahl, wer am schnellsten richtig liegt, bekommt zwei Punkte. Dauert gut zwei Minuten.

```command
/quiz start rounds:5
```

![Quizfrage mit vier Titeln](shot:quiz)

Danach läuft eure Musik an derselben Stelle weiter.

## 22:00, es wird voll

Die Freunde von Freunden sind da. Ab vier Leuten kann der Bot von selbst leiser werden, je mehr dazukommen, bis hinunter auf die Hälfte. Er zählt dafür nur Köpfe und hört niemandem zu. Den Schalter findest du im [Control Panel](/control-panel) unter „Automatisierung“, er heißt „Leiser bei mehr Leuten“.

Spielt ihr inzwischen in zwei Gruppen? Dann denk daran, dass der Bot immer nur in einem Sprachkanal sein kann. Die zweite Gruppe spielt ohne Musik oder kommt für die Pausen dazu.

Und wer im Musikkanal wissen will, was gerade läuft, muss nicht fragen. Unter „Klang und Warteschlange“ lässt sich einschalten, dass der Titel direkt am Sprachkanal steht.

## 23:30, das letzte Match

Es gibt immer noch ein letztes. Dann noch eins. Kündigt es mit einem Lied an, das nur dafür da ist. Nach drei Wochen weiß jeder ab dem ersten Takt Bescheid, und du musst nichts mehr sagen.

```command
/play euer schlusslied
```

Ist der Abend vorbei, beendet ihn `/stop`. Sind mindestens fünf Lieder gelaufen, bekommt ihr eine kleine Zusammenfassung: wie viele, wie lange und was am häufigsten dran war. Mit [Starter](/pricing) macht ein Knopf darunter eine Playlist daraus.

![Die letzten Lieder im Verlauf](shot:history)

## Falls jemand streamt

Dann gehört die Musik plötzlich auch den Zuschauern, und auf vielen Plattformen kann das Ärger geben. Unter „Klang und Warteschlange“ gibt es dafür den Streamer-Modus. Ist er an, spielt der Bot nur freie Musik aus zwei geprüften Quellen und zeigt dir den Hinweis, der in die Beschreibung deines Streams gehört. Eine Garantie, dass eine Plattform nie etwas stumm schaltet, kann dir allerdings niemand geben.

## Drei Dinge, die man erst nach ein paar Abenden weiß

**Im Match überspringt niemand.** Vereinbart das vorher. Ein schlechtes Lied dauert drei Minuten, ein Streit darüber dauert länger.

**Wer stirbt, darf wünschen.** Das macht aus dem Warten eine Belohnung. Bei schlechten Spielern hört man allerdings viel von deren Geschmack.

**Schweigen ist erlaubt.** Wenn alle konzentriert sind, tut eine Pause gut. `/pause`, und mit `/resume` geht es weiter, als wäre nichts gewesen.

> **Totenkopf:** Ich verliere jedes Spiel. Keine Daumen. Dafür ist meine Musik gut.

Der ganze Ablauf funktioniert im kostenlosen Plan. Mehr Ideen für Clans und Squads stehen auf der Seite für [Gaming-Server](/use-cases/gaming).
