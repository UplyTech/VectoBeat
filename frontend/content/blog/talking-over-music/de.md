# Reden und Musik zugleich
Musik im Hintergrund ist gemütlich, bis jemand „Was?“ sagt. Mit ein paar Zahlen und einem zweiten Kanal passt beides in denselben Abend.

Es gibt einen einfachen Test dafür, ob die Musik zu laut ist. Zähl fünf Minuten lang, wie oft jemand „Was?“ oder „Hä?“ sagt. Ab dreimal ist sie es.

## Die richtige Zahl finden

Startet ein Lied, das alle kennen, und redet dabei ganz normal. Dann geht einer mit der Lautstärke in Zehnerschritten herunter, bis man jedes Wort versteht. Bei den meisten landet das irgendwo um 30.

```command
/volume 30
```

Heb dir die Zahl als Startwert auf, dann müsst ihr sie nie wieder suchen:

```command
/profile set-volume 30
```

## Leute sind lauter als Musik

Mit vier Leuten ist das erledigt. Kommen mehr dazu, reden auch mehr gleichzeitig. Dafür gibt es im [Control Panel](/control-panel) unter „Automatisierung“ den Schalter „Leiser bei mehr Leuten“. Der Bot zählt dann, wie viele da sind, und nimmt sich zurück:

| Im Kanal | So laut im Vergleich zu sonst |
| --- | --- |
| Bis 3 | Unverändert |
| 4 bis 6 | 80 Prozent |
| 7 bis 10 | 65 Prozent |
| Ab 11 | Die Hälfte |

Gehen wieder welche, kommt die Musik zurück. Dreht jemand selbst am Regler, hat er das letzte Wort. Zuhören tut der Bot dabei niemandem, er kann nur Köpfe zählen.

![Leiser bei mehr Leuten, unter Automatisierung](shot:automation)

## Musik, die nicht mitredet

Die Lautstärke ist nur die halbe Miete. Eine Stimme im Lied und eine Stimme im Kopfhörer kämpfen um denselben Platz. Ohne Gesang darf die Musik deshalb merklich lauter sein, bevor es stört. Eine Stimmung wie `/mood focus` ist dafür ein guter Griff, auch wenn sich keiner konzentrieren will.

## Jeder für sich

Einer hört schlecht, die Nächste will mehr Musik. Dafür müsst ihr nichts gemeinsam verstellen. Rechtsklick auf den Bot, am Handy gedrückt halten, und jeder hat seinen eigenen Regler.

## Zwei Räume

Ab etwa acht Leuten hilft kein Regler mehr, weil zwei Gespräche gleichzeitig laufen. Macht es wie auf jeder Hausparty: Musik im Wohnzimmer, Reden in der Küche. Leg einen zweiten Sprachkanal an und nenn ihn genau so. Du wirst sehen, wo am Ende alle stehen.

![Der Totenkopf mit Brief und Sprechblase](scene:mail)
