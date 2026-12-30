# Von /play bis zum ersten Ton
Du drückst Enter, kurz darauf ist Musik da. Was in der Zwischenzeit passiert, Station für Station.

Es fühlt sich an wie ein Lichtschalter. Tatsächlich legt dein Befehl ein gutes Stück Weg zurück und wird unterwegs von mehreren Programmen angefasst, von denen jedes nur seinen kleinen Teil kennt. Wir laufen die Strecke jetzt zu Fuß ab.

```command
/play dein lieblingslied
```

![Befehle und die Antwort des Bots](shot:commands)

## Station 1: Discord

Dein Enter geht zuerst an Discord. Dort liegt eine Liste aller Befehle, die unser Bot angemeldet hat, deshalb konnte Discord dir schon beim Tippen Vorschläge machen. Discord schnürt ein Päckchen: welcher Server, welcher Textkanal, welche Person, welcher Suchtext. Das schickt es an den Bot.

Ab jetzt tickt eine Uhr. Discord wartet drei Sekunden auf eine Antwort, danach zeigt es „Die Anwendung reagiert nicht“. Drei Sekunden sind viel für einen Computer, aber wenig, wenn man erst eine Musiksuche befragen muss. Also sagt der Bot sofort „Moment, ich bin dran“ und gewinnt damit Zeit.

## Station 2: der Bot

Der Bot ist ein Python-Programm. Er benutzt discord.py, eine Bibliothek, die mit Discord reden kann. Bevor er irgendetwas sucht, stellt er Fragen.

- Bist du überhaupt in einem Sprachkanal? Wenn nicht, sagt er dir das, und der Satz verschwindet nach zehn Sekunden wieder.
- Darfst du auf diesem Server Lieder hinzufügen, oder ist das den DJs vorbehalten?
- Darf er selbst in deinen Kanal hinein und dort sprechen?

Passt alles, betritt er den Kanal. Du siehst ihn in der Liste auftauchen, während die Suche noch läuft.

## Station 3: die Suche

Hast du einen Link eingefügt, weiß der Bot schon, wohin. Bei einem Titel fragt er der Reihe nach: zuerst YouTube, findet er dort nichts, dann SoundCloud, danach Apple Music. Das Ergebnis merkt er sich eine Weile. Sucht gleich noch jemand dasselbe, geht es ohne Nachfragen.

Wer hier wirklich sucht, ist nicht der Bot selbst, sondern Lavalink. Das ist ein eigenes Programm, das nichts kann außer Musik, das aber sehr gut. Bot und Lavalink sind ständig verbunden und reden in kurzen Nachrichten miteinander.

## Station 4: die Hausordnung

Jetzt liegt ein Lied auf dem Tisch. Bevor es in die Warteschlange darf, schaut der Bot nach, was dein Server will.

1. Steht der Titel oder der Künstler auf der Sperrliste?
2. Gehört die Quelle zu eurem Plan?
3. Ist das Lied zu lang? Im kostenlosen Plan sind zehn Minuten die Grenze.
4. Hast du schon so viele Lieder warten, wie eine Person haben darf?
5. Ist noch Platz?

Fällt das Lied irgendwo durch, erfährst du den Grund. Das war uns wichtig, denn „geht nicht“ ohne Begründung ist die unfreundlichste Antwort, die ein Programm geben kann.

![Die Warteschlange im Player](shot:player)

## Station 5: der Ton

War die Warteschlange leer, sagt der Bot zu Lavalink: spiel das. Und jetzt kommt der Teil, den die meisten anders vermuten. Der Bot fasst den Klang nie an. Kein einziger Ton läuft durch ihn hindurch.

Lavalink holt das Lied von der Quelle, wendet an, was eingestellt ist, also Lautstärke und Klang, und verpackt alles als Opus. Das ist das Format, in dem Discord Sprache und Musik überträgt. Dann schickt es kleine Päckchen von je zwanzig Millisekunden direkt an den Sprachserver von Discord, fünfzig Stück in der Sekunde. Der verteilt sie an alle im Kanal.

Der Bot ist also eher Regisseur als Musiker. Drückst du auf Pause, gibt er Lavalink ein Zeichen. Das ist auch der Grund, warum der Bot nebenher Quizfragen stellen und Abstimmungen zählen kann, ohne dass die Musik ins Stolpern kommt.

## Station 6: alle anderen Bescheid sagen

Es läuft. Nun müssen es alle wissen, die gerade zusehen.

In Discord erscheint die Nachricht mit Cover, Fortschritt und Knöpfen. Damit euer Kanal nicht vollläuft, ist es immer dieselbe, sie wird etwa alle 15 Sekunden aufgefrischt. Wer das Control Panel offen hat, sieht die Platte losdrehen. Und in Redis, einer Datenbank, die alles im Arbeitsspeicher hält und deshalb sehr flink ist, landet eine Notiz: dieses Lied, diese Stelle, diese Warteschlange. Alle zehn Sekunden kommt eine neue.

Diese Notiz ist die Versicherung. Startet der Bot neu, etwa weil wir eine neue Version einspielen, liest er sie, kommt zurück in den Kanal und macht an derselben Stelle weiter.

![Zuletzt gelaufene Lieder im Verlauf](shot:history)

## Und wenn unterwegs etwas reißt?

Manchmal verschwindet ein Lied aus dem Netz, während es in eurer Warteschlange steht, oder eine Quelle bricht mitten im Refrain ab. Dann sucht der Bot dieselbe Aufnahme bei den anderen Diensten. Damit er keine Live-Fassung oder einen Remix erwischt, vergleicht er Titel, Künstler und Länge. Findet er sie, geht es an der Stelle weiter, an der es aufgehört hat. Nach drei vergeblichen Versuchen kommt das nächste Lied, und im Chat steht kurz, was los war.

## Wer macht was? Die Kurzfassung

| Programm | Aufgabe |
| --- | --- |
| Discord | Nimmt deinen Befehl an und verteilt den Ton im Kanal |
| Der Bot | Prüft Rechte und Regeln, führt die Warteschlange, schreibt Nachrichten |
| Lavalink | Sucht Lieder und liefert den Ton |
| Redis | Merkt sich, was gerade läuft |
| MySQL | Bewahrt Einstellungen und Pläne auf |
| Next.js | Zeigt dir das alles im Browser |

## Selbst nachsehen

Zwei Befehle geben dir einen kleinen Blick in den Maschinenraum. Der eine misst, wie schnell der Bot antwortet:

```command
/ping
```

Der andere zeigt, wie es dem Musikserver geht:

```command
/lavalink
```

Und wenn einmal gar nichts passiert, musst du nicht raten, an welcher Station es klemmt. Die [Statusseite](/status) fragt den Bot alle 30 Sekunden, ob er noch da ist. Ist dort alles grün, liegt es fast immer an Station 2, genauer gesagt an einem fehlenden Recht. Dafür gibt es die [Anleitung zur Fehlersuche](/guide/no-sound).

Den ganzen Weg kannst du auch im Quellcode nachlesen, er liegt offen auf GitHub. Die Liste der Programme mit einem Satz dazu steht unter [Technik, die wir nutzen](/technik).
