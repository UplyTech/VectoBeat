# Eine Website, die im Takt nickt
Fünf Leute auf einem Sofa, zwei Lampen und eine Regel: nie mehr als drei Lichtwechsel pro Sekunde. Ein Blick hinter die Startseite.

Oben auf unserer Startseite sitzen fünf Freunde auf einem Sofa. Alles ist grau, keiner redet. Dann drückst du auf Play, Farbe läuft ins Bild, und alle fünf nicken. Im Takt, und zwar bei jedem der vier Lieder, die dort liegen.

Das klingt nach einer Kleinigkeit. Es war keine. Musik und Bild haben im Browser nämlich nichts miteinander zu tun. Das eine kommt aus einem Lautsprecher, das andere aus einem Film, und beide haben ihre eigene Uhr.

![Der Totenkopf neben einem alten Radio](scene:radio)

## Ein kurzer Film für vier Lieder

Der Film vom Sofa dauert zwei Sekunden und läuft im Kreis. In diesen zwei Sekunden nicken alle viermal, das entspricht 120 Schlägen pro Minute. Das wäre schön, wenn Musik immer 120 hätte.

| Lied auf der Startseite | Schläge pro Minute | Der Film läuft |
| --- | --- | --- |
| Low Tide | 78 | Mit zwei Dritteln der Geschwindigkeit |
| Last Train Home | 104 | Etwas langsamer |
| Rooftop Static | 122 | Fast wie aufgenommen |
| Loose Cable | 132 | Ein Zehntel schneller |

Wir drehen also am Tempo des Films. Einen einzigen gibt es, und je nach Lied läuft er schneller oder langsamer. Bei Lo-Fi wirken die fünf dadurch müde, bei Rock ein bisschen überdreht. Das trifft es ganz gut.

## Warum das allein nicht reicht

Startest du zwei Uhren gleichzeitig, laufen sie nach einer Weile auseinander. Mit Film und Ton ist es genauso. Nach einer Minute nickt das Sofa ein wenig zu spät, und nichts sieht trauriger aus als Leute, die ein wenig zu spät nicken.

Deshalb schaut die Seite bei jedem Bild nach, an welcher Stelle im Takt die Musik gerade ist. Die Musik hat immer recht, der Film passt sich an. Hängt er hinterher, läuft er für einen Moment schneller, ist er voraus, trödelt er. Er springt nie. Ein Sprung fiele sofort auf, ein kleines Aufholen sieht niemand.

Auf derselben Seite steht auch ein Plattenteller, an dem du mit dem Finger drehen darfst. Hältst du die Platte fest, wird das Sofa in Ruhe gelassen. Fünf Leute, die rückwärts nicken, wollten wir niemandem zumuten.

## Zwei Lampen und eine Grenze

Zum Nicken gehört Licht. Links hängt eine orange Lampe, rechts eine violette, und sie wechseln sich im Takt ab. Hier hört der Spaß kurz auf, denn schnelles Blinken kann bei manchen Menschen einen Anfall auslösen.

Es gibt dafür eine anerkannte Regel aus den Richtlinien für barrierefreie Websites: Nichts darf öfter als dreimal in einer Sekunde blitzen. Wir bleiben deutlich darunter, auf zwei Wegen.

**Erstens über die Zahl.** Das Licht darf höchstens dreimal pro Sekunde wechseln, und als Blitz zählt erst ein Hin und Zurück. Bei 132 Schlägen pro Minute sind es rund zwei Wechsel pro Sekunde. Käme eines Tages ein Lied mit 180 dazu, würde das Licht von selbst jeden zweiten Schlag auslassen.

**Zweitens über die Helligkeit.** Beide Lampen sind etwa gleich hell. Wenn die eine geht und die andere kommt, ändert sich die Farbe im Raum, aber er wird nicht dunkel. Es wandert also mehr, als dass es blinkt.

> **Totenkopf:** In echten Clubs hält sich daran keiner. Deshalb tragen die da drin Sonnenbrillen.

## Wer keine Bewegung will

Vielen Menschen wird von wackelnden Seiten schlecht, oder sie können sich dann nicht konzentrieren. Handys und Computer haben dafür einen Schalter, der meist „Bewegung reduzieren“ heißt. Ist er an, steht das Sofa still. Farbe und Musik gibt es trotzdem.

Denselben Schalter findest du in deinem [Konto](/account), falls du es nur bei uns ruhiger magst. Er wirkt, bevor die Seite das erste Mal gezeichnet wird. Es zuckt also nichts kurz und hört dann erschrocken auf.

## Was du nicht siehst

Der Film wird erst geladen, wenn du auf Play drückst. Scrollst du weiter, und das Sofa ist nicht mehr im Bild, hält er an. Ein Nicken, das niemand sieht, kostet nur Akku.

Und die Musik? Die liegt in vier kleinen Dateien, die wir selbst berechnet haben. Darum kennen wir das Tempo so genau. Wir mussten es nicht messen, wir haben es hineingeschrieben.

## Und im Control Panel?

Jetzt fragst du dich vielleicht, warum die Platte im [Control Panel](/control-panel) sich dreht, aber nichts im Takt blinkt. Der Grund ist einfach: Eure Lieder kommen von überall, und bei denen steht kein Tempo dabei. Wir könnten raten. Ein Licht, das fast im Takt ist, wäre aber schlimmer als eins, das es gar nicht erst versucht.

![Die Platte im Player](shot:player)

In der Partyansicht für den Fernseher haben wir deshalb einen anderen Weg genommen. Dort hängen vier Lampen, die langsam schwenken. Eine Runde dauert zwischen 17 und 26 Sekunden, und jede hat ihre eigene Zeit, sodass sich das Bild kaum je wiederholt. Ihre Farben kommen aus dem Cover. Wechselt das Lied, fließen sie in gut zwei Sekunden zur nächsten Farbe hinüber. Nach einer Stunde Party merkst du nur, dass der Raum lebt, und kannst nicht sagen, warum.

![Die Partyansicht mit ihrem Licht](shot:party)

## Der einzige, der immer im Takt ist

Einer nickt übrigens ganz ohne Musik. Lädt eine Seite bei uns länger, siehst du den Totenkopf, und er nickt mit 112 Schlägen pro Minute. Das ist ungefähr das Tempo, in dem jemand gut gelaunt die Straße entlanggeht. Warten soll sich ja anfühlen, als käme gleich etwas.

## So prüfst du uns

Geh auf die Startseite, starte „Low Tide“ und zähl das Nicken fünfzehn Sekunden lang. Mal vier genommen solltest du nah an 78 landen. Dann wechsle auf „Loose Cable“ und schau, wie das Sofa einen Moment braucht, bis es sich gefangen hat.

Willst du danach wissen, wie das auf deinem eigenen Server klingt, geht das mit echten Liedern und echten Leuten. Nicken müssen sie allerdings selbst.

```command
/play house classics
```

Womit wir das alles gebaut haben, steht auf der Seite [Technik](/technik). Und wenn irgendwo etwas flackert, das nicht flackern soll, sag uns bitte [Bescheid](/support-desk). Bei diesem Thema antworten wir gern schnell.
