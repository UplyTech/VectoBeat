# Übergänge, die keiner merkt
Zwischen zwei Liedern liegt eine Sekunde, in der ein Abend kippen kann. Was Tempo, Tonart und Energie damit zu tun haben, und was der Bot dir abnimmt.

Achte einmal auf die Gespräche im Sprachkanal, wenn ein Lied endet. Oft werden sie genau dann leiser. Jemand sagt „so“, jemand steht auf. Passt das nächste Lied, redet nach zwei Takten wieder jeder weiter. Passt es nicht, fragt einer, wer das ausgesucht hat.

DJs verbringen viel Zeit mit diesen Sekunden. Du brauchst dafür weder ihr Pult noch ihr Gehör. Es reicht, wenn du dir vor dem Abend überlegst, welche Lieder nebeneinander stehen dürfen.

## Tempo: der Fuß merkt es zuerst

Dein Fuß wippt noch im alten Takt, wenn das neue Lied beginnt. Liegt der neue Takt nah am alten, rutscht er einfach hinein. Bei einem großen Sprung stolpert er.

Zähl bei beiden Liedern 15 Sekunden lang mit und nimm die Zahl mal vier. Dann hilft diese grobe Einteilung:

| Unterschied | Wie es sich anfühlt |
| --- | --- |
| Bis 5 Schläge | Merkt fast niemand |
| 5 bis 10 Schläge | Ein kleiner Schubs, meist angenehm |
| 10 bis 25 Schläge | Eine Stufe, über die man stolpert |
| Genau halb oder doppelt so schnell | Geht oft erstaunlich gut |

Die letzte Zeile ist ein alter Trick. Von einem Lied mit 140 Schlägen kommst du sanft zu einem mit 70, denn der Fuß darf im selben Tempo weiterwippen. Nur landet jetzt jedes zweite Wippen zwischen zwei Schlägen. So holst du einen schnellen Abend herunter, ohne dass jemand die Bremse hört.

![Der Totenkopf neben einem riesigen Kopfhörer](scene:sound)

## Tonart: der Magen merkt es

Manche Paare haben dasselbe Tempo und beißen sich trotzdem. Dann liegt es häufig an der Tonart, also an dem Vorrat an Tönen, aus dem ein Lied gebaut ist. Teilen sich zwei Lieder die meisten Töne, klingt das zweite wie eine Fortsetzung. Haben sie wenige gemeinsam, wirkt der Anfang für einen Moment schief, auch wenn niemand falsch spielt.

Noten lesen musst du dafür nicht. Summ den letzten Ton des alten Lieds weiter, während das neue anfängt. Fühlt sich dein Ton zu Hause, passt es. Willst du ihn sofort loswerden, passt es nicht.

Für alle, die es genauer mögen: C-Dur und a-Moll benutzen dieselben Töne und vertragen sich deshalb gut. C-Dur und G-Dur unterscheiden sich in einem einzigen. C-Dur und Fis-Dur haben kaum etwas gemeinsam, das hört man auch. Viele Musikseiten nennen zu einem Titel Tonart und Tempo, falls du nachsehen möchtest.

Wichtig ist das vor allem dann, wenn die Lieder dicht aufeinander folgen. Liegen zwei Sekunden Ruhe dazwischen, hat das Ohr den alten Ton halb vergessen.

## Energie: das merkt der ganze Raum

Zwei Lieder mit 120 Schlägen können völlig verschieden viel Kraft haben. Eins ist eine Stimme mit Gitarre, im anderen spielt eine ganze Bläsergruppe. Gib jedem Lied eine Zahl von eins bis fünf. Eins ist Kerzenlicht, fünf ist der Moment, in dem jemand auf einen Stuhl steigt.

Dann gilt: Nach oben gehst du in einzelnen Schritten, nach unten darfst du auch einmal zwei nehmen. Von zwei auf fünf erschrecken sich die Leute. Von fünf auf drei atmen sie auf.

Wichtig sind dabei die Ränder. Es zählt, wie das eine aufhört und wie das andere anfängt. Ein ruhiges Stück kann mit einem Knall enden, und mancher Partyhit braucht eine halbe Minute, bis er wach ist.

## Lieder haben verschiedene Türen

Es gibt Enden, die langsam verschwinden. Der Refrain läuft weiter und wird immer leiser, bis nichts mehr da ist. Danach passt fast alles, das leise beginnt.

Andere hören mit einem letzten Schlag auf. Die Lücke danach ist hart, also setz etwas dahinter, das sofort da ist. Und manche haben hinten noch dreißig Sekunden Applaus oder Stille hängen. Die gehören an den Schluss des Abends, wo sie niemanden stören.

Den Schluss eines Lieds hörst du dir vorher an, indem du hinspringst:

```command
/timeshift 3:10
```

Schreib dir zu jedem Lied zwei Wörter auf, eins für vorne, eins für hinten. „Leise, Knall.“ „Trommel, ausgeblendet.“ Das reicht völlig.

![Die Warteschlange im Player](shot:player)

## Eine kleine Übung mit vier Liedern

Angenommen, diese vier warten in zufälliger Reihenfolge. Die Lieder sind ausgedacht, die Zahlen typisch.

| Platz | Lied | Tempo | Energie | Vorne | Hinten |
| --- | --- | --- | --- | --- | --- |
| 1 | Disco mit Bläsern | 118 | 4 | Sofort da | Ausgeblendet |
| 2 | Ruhiger Pop | 96 | 2 | Leise | Ausgeblendet |
| 3 | House | 124 | 5 | Nur Trommel | Nur Trommel |
| 4 | Funk | 106 | 3 | Trommel | Letzter Schlag |

Vom Disco-Stück zum ruhigen Pop fällt die Energie um zwei und das Tempo um 22 Schläge. Danach geht es mit einem Satz auf 124 hinauf. Der Abend schaukelt.

Besser wird es so: Pop, Funk, Disco, House. Die Sprünge schrumpfen auf zehn, zwölf und sechs Schläge, und die Energie steigt jedes Mal um eins. Der Funk endet mit einem Schlag, die Disco ist sofort da. Dafür genügen zwei Handgriffe:

```command
/move 1 4
/move 2 4
```

Jeder Befehl nennt erst den Platz, auf dem ein Lied steht, dann den neuen. Im [Control Panel](/control-panel) ziehst du die Lieder stattdessen mit dem Finger oder der Maus.

## Was der Bot dabei übernimmt

Ab dem Plan [Pro](/pricing) gibt es den Schalter „Sanfter Übergang“. Das laufende Lied wird in seinen letzten rund zwei Sekunden leiser. Dann ist es zu Ende, das nächste beginnt leise und kommt in etwa derselben Zeit auf die alte Lautstärke.

Vielleicht kennst du es von DJs anders: Dort spielen beide Lieder eine Weile gleichzeitig. Beim Bot nicht. Die Lieder kommen nacheinander, übereinander liegen sie nie. Er gleicht auch kein Tempo an und verschiebt keine Tonart. Er nimmt den harten Kanten die Schärfe, die Reihenfolge bleibt deine Aufgabe.

Das hat einen Vorteil. Wenn nie zwei Lieder zugleich klingen, können sich ihre Töne nicht direkt reiben. Eine etwas unpassende Tonart verzeiht das Ohr so leichter.

Zwei Dinge solltest du wissen:

- Überspringt jemand ein Lied, ist es sofort weg. Leiser wird es nur am eigentlichen Ende.
- Zum Ausprobieren lässt du ein Lied ganz durchlaufen. Springst du mit `/timeshift` nach hinten, passt der Zeitpunkt für das Ausblenden nicht mehr.

> **Totenkopf:** Mein Übergang war auch eher abrupt. Hinterher hat keiner gefragt, ob die Tonart passt.

## Ohne Pro

Dann schließt ein Lied ans nächste an, so wie es aufgenommen wurde. Alles, was oben über Reihenfolge steht, funktioniert genauso. Such dir einfach mehr Lieder, die von selbst leiser werden, die bringen ihren Übergang schon mit.

Bei Alben ist das ohnehin die bessere Wahl. Dort hat sich jemand überlegt, wie lang die Pause zwischen zwei Stücken sein soll, und bei Konzertaufnahmen läuft der Applaus über die Grenze hinweg. Ein Ausblenden schneidet da nur hinein. Für einen Albumabend schaltest du den sanften Übergang also besser aus.

## Wann ein Bruch richtig ist

Zwei Stunden ohne eine einzige Kante machen müde. Ab und zu darf es krachen, wenn du es so meinst. Nach dem höchsten Punkt des Abends tut ein ganz stilles Lied gut, gerade weil keiner damit rechnet. Und wenn alle nur noch auf ihre Handys schauen, hilft ein Anfang, den jeder nach einer Sekunde erkennt.

![Vier Freunde mit Kopfhörern auf dem Sofa](scene:crowd)

Setz so einen Bruch höchstens einmal pro Stunde. Drückst du danach auf `/shuffle`, war allerdings die ganze Arbeit umsonst.

Beim nächsten Abend kannst du es prüfen, ohne jemanden zu fragen. Hör beim Wechsel nicht auf die Musik, sondern auf die Leute. Redet jemand mitten im Satz weiter, während das Lied wechselt, hast du es geschafft.
