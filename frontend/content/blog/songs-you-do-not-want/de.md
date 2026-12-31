# Lieder, die bei euch nicht laufen sollen
Jeder Server hat dieses eine Lied. So sorgst du dafür, dass es draußen bleibt, und ein paar Unschuldige nicht gleich mit.

Es hat keinen Sinn, es beim Namen zu nennen, sonst haben wir es alle den Rest des Tages im Kopf. Ihr wisst, welches ihr meint. Trag es ein und lebt in Frieden.

Die Sperrliste liegt im [Control Panel](/control-panel) unter „Klang und Warteschlange“, bei „Welche Lieder dürfen laufen?“. Sie kostet nichts. Du schreibst Titel oder Künstler hinein, mit Komma getrennt.

![Der Player, in dem das Lied ab jetzt fehlt](shot:player)

## Wie sie denkt

Der Bot vergleicht jeden Eintrag mit Titel und Künstler. Groß oder klein ist egal, aber es müssen ganze Wörter sein. Daraus ergibt sich, was passiert:

| Du schreibst | Es trifft | Es trifft nicht |
| --- | --- | --- |
| Hai | „Baby Hai“ | „Haiti“ |
| Love | Alles mit „Love“ im Titel, also ein Drittel der Musikgeschichte | „Lovely“ |
| Love Shack | Genau dieses | Andere Liebeslieder |

Schreib deshalb lieber zwei Wörter als eins. Ein einzelner Buchstabe wird übergangen, der hätte zu viele Feinde. Platz ist für zweihundert Einträge. Wer mehr braucht, sollte über den Freundeskreis nachdenken.

## Wo sie gilt

Überall, wo Lieder hereinkommen: bei Befehlen, im Browser, in Playlists und im Quiz. Fügt jemand eine ganze Liste ein, lässt der Bot nur die gesperrten weg und sagt, wie viele es waren. Was in der Warteschlange schon wartet, nimmst du von Hand heraus:

```command
/remove 3
```

## Der Schalter für explizite Lieder

Daneben steht „Explizite Lieder sperren“. Er hat eine Grenze, die du kennen solltest. Der Bot bekommt von den Musikdiensten keine Altersangabe. Er kann nur lesen, was im Titel steht, etwa „Explicit“ oder „Uncensored“ in Klammern. Steht dort nichts, läuft das Lied.

Für einen Server mit Kindern reicht das nicht. Dort ist eine eigene Playlist der bessere Weg, und unter „Rechte und DJs“ stellst du das Hinzufügen auf „DJs“.

![Wer Lieder hinzufügen darf](shot:dj)

## Bevor du sperrst

Frag dich, ob es das Lied ist oder die Häufigkeit. Ist es dreimal am Abend zu viel, einmal aber lustig, hilft die [Abstimmung](/features/votes-and-limits) mehr als ein Verbot. Verbotene Lieder werden erfahrungsgemäß gesungen.

> **Totenkopf:** Auf meiner Liste steht nur „Highway to Hell“. Die Strecke wird überschätzt.
