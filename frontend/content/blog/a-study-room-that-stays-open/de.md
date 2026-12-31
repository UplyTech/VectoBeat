# Ein Lernraum, der offen bleibt
Ein Sprachkanal, in dem niemand redet und immer leise Musik läuft. Einrichten dauert eine halbe Stunde, danach macht er fast alles allein.

Allein am Schreibtisch hält man vielleicht vierzig Minuten durch. Sitzen drei andere daneben und arbeiten auch, werden zwei Stunden daraus. Dafür muss niemand etwas sagen, es reicht zu wissen, dass sie da sind. Ein Lernraum auf Discord macht genau das, und er hat keine Öffnungszeiten.

![Der Totenkopf vor einer riesigen Uhr](scene:clock)

Vorweg, damit du nicht am Ende enttäuscht bist: Der Raum hier unten nutzt zwei Dinge aus dem Plan [Starter](/pricing), nämlich gespeicherte Playlists und einen Bot, der auch im leeren Kanal bleibt. Weiter unten steht, wie weit du ohne Plan kommst. Das ist weiter, als man denkt.

## Schritt 1: der Kanal

Leg in Discord einen Sprachkanal an und nenn ihn so, dass keiner zum Quatschen hineingeht. „Stillarbeit“ ist klarer als „Lernen“.

Jetzt der Kniff. Nimm in den Einstellungen dieses Kanals der Rolle `@everyone` das Recht „Sprechen“ weg. Damit ist es dort wirklich still, auch wenn jemand sein Mikrofon vergisst. Dem Bot erlaubst du „Sprechen“ ausdrücklich, denn für Discord ist Musik Sprechen. Vergisst du das, sitzt ihr sehr konzentriert in absoluter Ruhe.

Ob alles stimmt, sagt dir der Bot, wenn du in dem Kanal bist:

```command
/permissions
```

Ein Textkanal daneben tut gut. Dort schreibt man hinein, was man heute schaffen will. Das klingt nach Schule, hilft aber, denn einen aufgeschriebenen Plan lässt man ungern liegen.

## Schritt 2: die Musik

Vierzig bis sechzig Stücke sind eine gute Größe. Weniger, und ihr kennt nach einer Woche jede Note. Mehr, und niemand hat Lust, sie auszusuchen. Eine Mischung, die lange trägt:

- Lo-Fi, weil es gleichmäßig ist und nichts von dir will.
- Ruhige Klavierstücke und Ambient für Texte, die du wirklich verstehen musst.
- Leise Elektronik für Aufgaben, die man abarbeitet.
- Keinen Gesang in einer Sprache, die ihr versteht. Das Gehirn hört sonst mit.

Wenn du nicht bei null anfangen willst, lass dir eine Grundlage geben und wirf raus, was stört:

```command
/mood focus
```

Hör einmal quer durch. Stücke, die leise beginnen und dann explodieren, haben hier nichts zu suchen. Ist die Warteschlange gut, speicherst du sie. Dafür brauchst du das Recht „Server verwalten“.

```command
/playlist save focus
```

![Playlists im Control Panel](shot:playlists)

## Schritt 3: leise ab der ersten Sekunde

Hintergrundmusik ist dann richtig, wenn man vergisst, dass sie läuft. Der Startwert gilt jedes Mal, wenn der Bot dazukommt.

```command
/profile set-volume 30
```

Im Player im Control Panel gibt es außerdem den Klang „Nacht“: weniger Bass, weichere Höhen. Er ist für späte Stunden gedacht, passt aber auch hier.

## Schritt 4: im Kreis laufen lassen

```command
/loop Queue
```

Nach dem letzten Stück beginnt wieder das erste. Schalte dann im Control Panel unter „Klang und Warteschlange“ noch „Rund um die Uhr bleiben“ ein. Von da an sitzt der Bot im Kanal und spielt, auch wenn gerade niemand da ist. Wer um halb sieben morgens als Erster kommt, betritt einen Raum, in dem schon Licht brennt. Dafür der ganze Aufwand.

Ein zweiter Schalter an derselben Stelle zeigt das laufende Stück direkt am Sprachkanal an. Dafür braucht der Bot in Discord das Recht, den Status des Sprachkanals zu setzen. So sieht man schon in der Kanalliste, dass dort etwas läuft, und klickt eher einmal hinein.

## Schritt 5: Pausen, die man hört

Viele arbeiten gern in Blöcken, zum Beispiel 25 Minuten Arbeit und 5 Minuten Pause. Dafür braucht ihr keine App. Bau die Pause in die Playlist ein.

| Abschnitt | Was in der Liste steht | Dauer |
| --- | --- | --- |
| Arbeiten | Acht bis zehn ruhige Stücke | etwa 25 Minuten |
| Pause | Zwei Lieder mit Gesang, die alle mögen | etwa 7 Minuten |
| Arbeiten | Wieder acht bis zehn ruhige Stücke | etwa 25 Minuten |

Sobald jemand singt, steht ihr auf. Sobald niemand mehr singt, setzt ihr euch wieder hin. Nach einer Woche geht das von allein. Wichtig ist nur, dass niemand die Liste mischt, sonst wird aus dem Stundenplan ein Glücksspiel.

> **Totenkopf:** In meiner Pause mache ich nichts. In der Arbeitszeit auch nicht. Es ist erstaunlich entspannend.

## Schritt 6: drei Regeln an die Tür

Pinn sie im Textkanal an, kurz und ohne Drohung.

1. Hier wird nicht geredet, dafür gibt es andere Kanäle.
2. Musikwünsche kommen in den Textkanal und nicht in die Warteschlange.
3. Man darf einfach gehen, ohne sich abzumelden.

Damit Regel zwei auch gilt, wenn jemand sie nicht liest, stellst du unter „Rechte und DJs“ das Hinzufügen von Liedern auf „DJs“.

## Und ohne Plan?

Geht auch, mit zwei Abstrichen.

**Die Playlist** liegt dann bei einem Musikdienst, und der Erste, der morgens kommt, fügt ihren Link hinter `/play` ein. Bis zu 100 Stücke passen in die Warteschlange. Mit `/loop Queue` läuft auch das im Kreis.

**Der Bot** geht, wenn der Raum leer ist, von Haus aus nach fünf Minuten. Du kannst das auf bis zu sechzig hochsetzen. So übersteht er jede Mittagspause, nur nicht die Nacht. Kommt vorher jemand zurück, spielt er dort weiter, wo er aufgehört hat.

Für eine Lerngruppe, die sich verabredet, reicht das völlig. Der Plan lohnt sich erst, wenn Leute zu ganz verschiedenen Zeiten kommen.

![Ein ruhiger Abend mit Lampe und Buch](scene:night)

## Nach zwei Wochen

Schau in die Statistik und achte auf die Stunden. Oft stellt sich heraus, dass der Raum an ganz anderen Zeiten lebt, als du gedacht hast, zum Beispiel sonntags um elf. Dann weißt du, wann es sich lohnt, selbst dort zu sitzen. Räume bleiben voll, wenn schon jemand da ist. Tausch bei der Gelegenheit auch zehn Stücke aus, sonst hören die Stammgäste irgendwann nur noch die Übergänge.

Einen Beispieltag mit Uhrzeiten findest du auf der Seite für [Lerngruppen](/use-cases/study), und die Kurzfassung der Technik in der Anleitung [Musik den ganzen Tag laufen lassen](/guide/around-the-clock).
