# Karaoke im Sprachkanal, ein ganzer Abend
Von der Tonprobe bis zum letzten Refrain: wie ihr zusammen singt, obwohl jeder in seinem eigenen Zimmer sitzt.

Karaoke über das Internet hat einen Haken, und den nennen wir gleich am Anfang. Eure Stimmen und die Musik brauchen verschieden lange, bis sie bei den anderen ankommen. Zwei Leute können deshalb nicht sauber im Chor singen. Einer allein, während die anderen zuhören und danach klatschen, klappt dagegen gut. Der ganze Abend hier ist darum herum gebaut.

![Der Totenkopf neben einem riesigen Kopfhörer](scene:sound)

## Was du vorher brauchst

Einen Sprachkanal, einen Textkanal daneben und fünf Lieder, von denen du weißt, dass alle sie kennen. Mehr nicht. Fünf reichen, weil der Rest von selbst kommt, sobald die Ersten gesungen haben. Der Bot holt die Liedtexte selbst, und zwar von LRCLIB, einer offenen Sammlung im Netz. Dort steht bei vielen Liedern neben jeder Zeile auch die Sekunde, in der sie gesungen wird.

Zu vielen, aber nicht zu allen. Probier deine fünf Eröffnungslieder deshalb am Nachmittag aus. Das geht allein und dauert zehn Minuten: Lied starten, dann

```command
/karaoke
```

und schauen, was im Chat erscheint. Kommt der Hinweis, dass es zu diesem Lied keinen Text mit Zeiten gibt, probier eine andere Version oder nimm ein anderes Lied. Schreib dir auf, was klappt. Diese Liste wird mit jedem Abend länger und nimmt dir irgendwann die ganze Vorbereitung ab.

## So sieht es aus

Der Bot schickt eine Nachricht, die sich mitbewegt. Groß steht die Zeile, die gerade dran ist. Darüber klein die letzte, darunter die nächsten drei, damit du weißt, was auf dich zukommt. Die Zeile wechselt einen Augenblick zu früh. Das ist Absicht, denn lesen musst du sie ja vor dem Singen.

![Liedtext Zeile für Zeile im Chat](shot:karaoke)

Karaoke bleibt an, auch wenn das nächste Lied beginnt. Derselbe Befehl schaltet es wieder aus, und die Nachricht verschwindet.

## Tonprobe, fünfzehn Minuten vor Beginn

Hier entscheidet sich, ob der Abend Spaß macht. Geht die Liste einmal zusammen durch.

1. **Alle setzen Kopfhörer auf.** Läuft die Musik bei jemandem über Boxen, fängt sein Mikrofon sie wieder ein, und alle hören sie doppelt.
2. **Wer singt, schaltet die Rauschunterdrückung von Discord aus.** Sie ist dafür gemacht, Sprache durchzulassen und alles andere wegzufiltern. Einen lang gehaltenen Ton hält sie gern für einen Staubsauger. Du findest den Schalter in den Einstellungen unter „Sprache & Video“.
3. **Musik leiser als die Stimme.** Fang niedrig an und geh langsam hoch, bis man beides gut hört.

```command
/volume 40
```

4. **Wer nicht singt, schaltet sich stumm.** Das ist nicht unhöflich, das ist die Bühne für den anderen.

Will jemand die Musik für sich lauter haben, muss er den Bot nicht für alle verstellen. Rechtsklick auf den Bot im Sprachkanal, am Handy gedrückt halten, und schon ist da ein Regler, der nur für die eigenen Ohren gilt.

## Der Ablauf

**20:00, einsingen ohne Druck.** Startet zwei Lieder, bei denen alle gleichzeitig mitmachen, jeder stumm für sich zu Hause. Klingt albern, funktioniert aber: Nach drei Minuten hat jeder schon gesungen, und keiner hat es gehört.

**20:15, der Erste.** Das bist du. Gastgeber fangen an, und zwar mit einem Lied, das sie nicht besonders gut können. Damit liegt die Latte da, wo sie hingehört, und niemand muss sich mehr entschuldigen.

**20:20 bis 21:15, die Runde.** Jeder trägt ein Lied mit `/play` ein und singt, wenn es dran ist. Die Warteschlange ist damit gleichzeitig die Reihenfolge der Sänger. Praktisch: Der Player zeigt an, wer sich das Lied gewünscht hat, also wer jetzt das Mikrofon anschalten muss.

Damit niemand dreimal hintereinander dran ist, gibt es im Control Panel unter „Klang und Warteschlange“ den Schalter „Abwechseln“. Dann bekommt jede Person reihum ein Lied, egal wer wie schnell getippt hat.

**21:15, Pause.** Zehn Minuten ohne Liedtext. Trinken, reden, neue Lieder aussuchen. Lass leise etwas Ruhiges laufen, dann weiß jeder, dass es weitergeht. `/mood chill` ist dafür genau richtig.

**21:25, Doppel.** Ja, zwei Leute im Chor klappt nicht. Ein Wechselgesang schon: Einer nimmt die Strophen, der andere die Refrains. An der Stelle, an der ihr übergebt, macht eine kleine Verschiebung nichts aus.

**22:15, Finale.** Alle Mikrofone an, ein Lied, das jeder kann, und niemand hört auf den Takt. Es wird furchtbar klingen. Davon redet ihr nächste Woche noch.

## Auf dem Fernseher

Sitzen zwei oder drei von euch im selben Zimmer, hol den Text vom Handy auf den großen Bildschirm. Im Control Panel gibt es beim Player die Partyansicht, und die zeigt Cover und Liedtext so groß, dass man vom Sofa aus mitlesen kann.

![Die Partyansicht mit Cover und Liedtext](shot:party)

## Was schiefgehen kann

**Der Text läuft zu früh oder zu spät.** Dann passt die Version nicht. Ein Musikvideo mit langem Vorspann hat andere Zeiten als die Fassung vom Album. Such das Lied noch einmal und nimm eine andere Aufnahme.

**Es kommt gar kein Text.** Meist ist im Titel zu viel drin, etwa „Live in“ und ein Jahr. Auch hier hilft die Fassung vom Album. Bei sehr neuen oder sehr kleinen Liedern hat ihn vielleicht noch niemand aufgeschrieben.

**Der Gesang klingt abgehackt.** Zurück zu Punkt zwei der Tonprobe. Es ist fast immer die Rauschunterdrückung.

**Keiner traut sich.** Mach eine Runde, in der nur gesprochen wird. Einen Liedtext so ernst vorzulesen wie ein Gedicht ist eine eigene Kunst, und danach ist Singen leicht. Es hilft auch, das Publikum kleiner zu machen: Drei Leute in einem eigenen Sprachkanal sind schneller aufgetaut als zwölf.

> **Totenkopf:** Ich habe weder Lunge noch Kehlkopf und singe trotzdem mit. Was ist deine Ausrede?

Karaoke gibt es in jedem Plan. Wer lieber rät als singt, findet in der [Anleitung zu Quiz und Karaoke](/guide/quiz-karaoke) auch das Gegenstück dazu.
