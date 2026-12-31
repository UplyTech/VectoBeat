# Fünf Sekunden Hallo
Du kommst in den Sprachkanal, und kurz erklingt dein Lied. Wie das Begrüßungslied funktioniert und wie man es nicht übertreibt.

Boxer haben eine Einlaufmusik. Du kommst seit Jahren in denselben Kanal, und nichts passiert. Das lässt sich ändern, vorausgesetzt, zwei Seiten sind einverstanden.

![Der Totenkopf mit Partyhut](scene:gift)

**Der Server sagt Ja.** Wer ihn verwaltet, öffnet im [Control Panel](/control-panel) die „Automatisierung“ und legt unter „Wenn, dann“ eine Regel an. Sie liest sich wie ein Satz: Wenn jemand den Kanal betritt, dann läuft das Begrüßungslied.

**Du sagst Ja.** Dein Lied suchst du dir selbst aus, in Discord. Dazu nennst du die Sekunde, ab der es losgehen soll, und wie lange. Mehr als fünf Sekunden gibt es nicht, und das ist gut so.

```command
/greeting set
```

Ohne eigenes Lied passiert bei dir nichts. Niemand wird ungefragt angekündigt.

![Regeln unter Automatisierung](shot:automation)

## Was dabei passiert

Läuft gerade etwas, macht der Bot kurz Platz, spielt deine fünf Sekunden und fährt an derselben Stelle fort. Fliegst du wegen schlechtem WLAN dreimal hintereinander raus, wirst du nicht dreimal gefeiert. Erst nach einer halben Stunde zählt es wieder als Auftritt. Und im Verlauf taucht die Begrüßung nicht auf, sonst wäre dein Lied bald das meistgespielte auf dem Server.

## Gute fünf Sekunden finden

- Nimm die Stelle, an der es losgeht, und nicht den Anfang. Intros sind meist länger als fünf Sekunden.
- Eine Melodie wirkt besser als ein Schrei. Beim ersten Mal lacht man über den Schrei, beim zwanzigsten nicht.
- Spiel es dir vorher allein vor. Laut im Kopf und laut im Kanal sind zweierlei.

Bei mehr als zehn Leuten würden wir die Regel ausschalten. Sonst besteht der Beginn eines Abends aus lauter Fanfaren, und dazwischen versucht jemand, einen Satz zu beenden.

Du hast genug von deinem Auftritt? `/greeting remove` löscht ihn überall, und zwar sofort.
