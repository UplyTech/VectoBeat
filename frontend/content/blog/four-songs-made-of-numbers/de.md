# Vier Lieder aus lauter Zahlen
Auf der Startseite läuft Musik, die niemand eingespielt hat. Wie man aus Rechnungen eine Bassdrum macht, und eine Gitarre auch.

Eine Seite über Musik, auf der man nichts hört, ist ein trauriger Ort. Fremde Lieder durften wir dort nicht einfach abspielen, denn die gehören jemandem. Also haben wir vier eigene gebaut. Ohne Studio, ohne Instrumente und ohne eine einzige Aufnahme. Es gibt ein Python-Skript, und wenn man es startet, fallen vier Musikstücke heraus.

![Der Totenkopf neben einem alten Radio](scene:radio)

| Stück | Stil | Tempo | Länge der Schleife |
| --- | --- | --- | --- |
| Low Tide | Lo-Fi | 78 BPM | knapp 25 Sekunden |
| Last Train Home | Synthwave | 104 BPM | gut 18 Sekunden |
| Rooftop Static | House | 122 BPM | knapp 16 Sekunden |
| Loose Cable | Rock | 132 BPM | gut 14 Sekunden |

Jedes ist acht Takte lang und läuft im Kreis. Auf der Startseite kannst du sie auflegen, mit dem Finger anhalten und rückwärts ziehen.

## Klang ist eine Zahlenreihe

Ein Lautsprecher bewegt sich vor und zurück. Wo er in jedem Moment steht, lässt sich aufschreiben, und auf einer CD passiert das 44.100-mal in der Sekunde. Mehr ist digitaler Klang nicht: eine sehr lange Liste von Positionen. Normalerweise kommt diese Liste aus einem Mikrofon. Man kann sie aber genauso gut ausrechnen.

Eine gleichmäßige Welle ergibt einen Ton. Schwingt sie 440-mal in der Sekunde, ist es das A, nach dem Orchester stimmen. So ein reiner Ton klingt nach Hörtest. Interessant wird es, wenn man Wellen verbiegt, stapelt oder sterben lässt.

## Eine Bassdrum aus einem fallenden Ton

Schlag mit der flachen Hand auf eine große Trommel. Im ersten Augenblick ist das Fell straff und der Ton hoch, dann entspannt es sich und er sinkt. Genau das rechnet das Skript nach. Der Ton beginnt bei 190 Schwingungen und rutscht in wenigen Hundertsteln auf 49. Ganz am Anfang liegt noch ein winziges Rauschen, vier Tausendstel lang, das ist der Klick des Schlägels. Zusammen macht es wumm.

Die anderen Trommeln sind im Grunde Rauschen, unterschiedlich zurechtgeschnitten:

- **Hi-Hat:** Rauschen, von dem nur die höchsten Höhen übrig bleiben, und das nach ein paar Hundertsteln weg ist.
- **Snare:** Rauschen und ein kurzer Ton, beide zusammen angezerrt.
- **Klatschen:** drei sehr kurze Rauschstöße im Abstand von etwa einer Hundertstelsekunde und dann ein Nachklang. Denn mehrere Leute klatschen nie exakt gleichzeitig. Mit nur einem Stoß klingt es nach einem, der allein im Saal sitzt.

## Eine Gitarre, die mit Zufall beginnt

Der schönste Teil ist die Saite. Zupfst du sie, bekommt sie einen ungeordneten Stoß, und dann bleibt nur übrig, was zu ihrer Länge passt. 1983 haben Kevin Karplus und Alex Strong dafür ein erstaunlich kurzes Rezept veröffentlicht. Nimm eine Handvoll Zufallszahlen, genau so viele, wie eine Schwingung lang ist. Spiel sie im Kreis. Bei jeder Runde ersetzt du jede Zahl durch den Mittelwert von zwei benachbarten und machst sie einen Hauch leiser.

Mehr passiert nicht, und trotzdem hört man eine Saite, die hell anfängt und dunkler ausklingt.

Für das Rockstück läuft dieser Klang dann durch eine Kurve, die laute Stellen platt drückt. Das macht aus der Zupfgitarre eine verzerrte. Danach werden die obersten Höhen abgeschnitten, weil auch ein echter Gitarrenlautsprecher sie nicht schafft. Zwei davon, eine links und eine rechts, jede um ein paar Tausendstel verschieden im Einsatz, und es steht eine Band im Raum. Dieselbe Saite, tiefer gestimmt, spielt nebenbei noch den Bass, nur viel sanfter verzerrt.

![Der Totenkopf mit riesigem Kopfhörer](scene:sound)

## Fehler mit Absicht

Rechnet man alles auf den Punkt genau, klingt es nach Nähmaschine. Also stehen im Skript kleine Ungenauigkeiten. Beim Lo-Fi-Stück kommt die Snare dreieinhalb Hundertstel eines Schlags zu spät, und jede zweite Hi-Hat schleppt noch mehr. Die Töne eines Akkords starten ein bisschen nacheinander, wie Finger, die nicht alle gleich schnell sind.

Dazu 420 Knackser an zufälligen Stellen. Zufall am Computer ist übrigens nie ganz zufällig, er beginnt mit einer Startzahl. Unsere ist 2021, das Jahr, in dem VectoBeat angefangen hat. Deshalb knackt es bei jedem Durchlauf an denselben Stellen.

## Eine Schleife ohne Naht

Ein Stück, das nach sechzehn Sekunden von vorn beginnt, verrät sich meistens an der Naht. Da hängt noch ein Nachhall in der Luft, und zack, ist er weg. Im Skript klingt deshalb alles, was über das Ende hinausreicht, am Anfang weiter. Das Ende eines Beckens liegt unter dem ersten Schlag. Nach der ersten Runde fällt das niemandem mehr auf.

MP3-Dateien haben außerdem die Eigenart, vorn ein wenig Stille anzufügen, und niemand weiß genau, wie viel. Darum steckt vor dem Stück noch eine Viertelsekunde vom Schluss und dahinter eine vom Anfang. Der Plattenspieler der Seite kann dann irgendwo in diesem Bereich einsteigen, und es passt immer.

## Vier gleich laute Nachbarn

Zum Schluss misst das Skript, wie laut jedes Stück wirkt, und zieht alle auf denselben Wert. Sonst würde dich der Rock nach dem Lo-Fi vom Stuhl werfen. Dann noch ein wenig weniger Tiefen, weil die meisten Leute am Handy oder Laptop zuhören, und fertig ist die Datei.

> **Totenkopf:** Die ganze Band passt in ein Skript. Keiner kommt zu spät zur Probe, und keiner isst meine Chips.

## Selbst probieren

Fang auf der Startseite mit „Rooftop Static“ an, dem House-Stück, und schieb am Mischpult den Bass ganz nach unten. Was übrig bleibt, sind Klavier und Klatschen, und auf einmal hörst du, wie viel Arbeit die Bassdrum macht. Danach das Gleiche mit den Höhen.

![Der Totenkopf am Mischpult](scene:mixer)

Im Bot gibt es so ein Mischpult nicht, aber im [Control Panel](/control-panel) hat der Player eine kleine Auswahl an Klängen: mehr Bass, klare Stimmen und Nacht. Und wenn du von unseren vier Stücken genug hast, was nach vierzig Runden verständlich wäre:

```command
/mood
```

Da spielen dann echte Menschen.
