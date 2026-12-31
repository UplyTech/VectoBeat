# Wie der Totenkopf gebaut ist
Er lässt sich drehen, nickt beim Laden und erschrickt mit dir. Dahinter stecken eine Formel, ein paar Dutzend Bilder und ein Trick.

Fass ihn auf der Startseite ruhig einmal an. Mit dem Finger kannst du ihn herumdrehen, und wenn du ihn anstupst, beschwert er sich. Du könntest ihn für eine 3D-Figur halten, die dein Browser gerade ausrechnet. In Wahrheit siehst du Fotos. Sehr viele Fotos von etwas, das es nie gab.

![Der Totenkopf vor einem Regal voller Schallplatten](scene:shelf)

## Ein Schädel aus Formeln

Die Figur entsteht in Blender, einem freien Programm für 3D. Normalerweise zieht man dort mit der Maus an einem Klumpen, bis er nach etwas aussieht. Unser Schädel ist stattdessen ein Programm. Ein Python-Skript beschreibt ihn, und Blender führt es aus.

Die Beschreibung funktioniert so: Für jeden Punkt im Raum lässt sich ausrechnen, wie weit er von der Oberfläche entfernt ist. Bei einer Kugel ist das einfach, Abstand zur Mitte minus Radius. Ein Schädel ist dann eine Sammlung solcher Grundformen. Eine große gestauchte Kugel für den Hinterkopf, eine kleinere für das Gesicht, längliche Wülste für Jochbein und Augenbrauen. Dazwischen steht eine Rechnung, die zwei Formen weich ineinander laufen lässt, wie zwei Wassertropfen, die sich berühren.

Augenhöhlen, Nase und Mund werden auf dieselbe Weise wieder abgezogen. Am Schluss sucht ein Verfahren mit dem schönen Namen „Marching Cubes“ alle Stellen, an denen der Abstand genau null ist, und legt dort eine Haut aus kleinen Dreiecken darüber. Das ist der Knochen.

Der Vorteil zeigt sich bei den Gesichtern. Die Grimasse beim Anstupsen und das Grinsen danach sind keine neuen Modelle, sondern ein paar andere Zahlen: Mund breiter, Braue höher, Lid weiter offen.

## Warum die Zähne einzeln sind

Zähne aus einem Stück sehen sofort nach Gebiss aus. Deshalb setzt das Skript jeden für sich. Es kennt die Kurve des Mundes, geht sie entlang, misst an jeder Stelle, wie der Kiefer gerade steht, und dreht den Zahn passend dazu. Die vorderen sind etwas breiter als die äußeren. Wenn der Mund sich verändert, wandern alle mit. Beim Erschrecken sind es nur vier statt sechs in einer Reihe, denn der Mund ist dann klein und rund, und mehr hätten keinen Platz.

Danach kommt die Kleidung. Auch die Kapuze ist eine Formel, mit eingerechneten Falten. Dazu zwei Kordeln, und natürlich die Kopfhörer in Orange und Violett, ohne die er nicht aus dem Haus geht.

## Fotografieren

Jetzt stellt das Skript Lampen auf: ein warmes Licht von links vorn, ein violettes von rechts, ein orangefarbenes von hinten. Dann rechnet Blender, wie das Licht durch die Szene läuft, und speichert ein Bild mit durchsichtigem Hintergrund. Danach dreht das Skript den Kopf ein Stück und drückt wieder ab.

So sind diese Aufnahmen entstanden:

| Wofür | Bilder |
| --- | --- |
| Einmal rundherum, zum Drehen mit dem Finger | 24 |
| Ein Nicken von oben nach unten und zurück | 8 |
| Atmen im Schlaf | 4 |
| Erschrecken, Suchen, Freuen | 3 |

Dazu kommen drei mit Hut, denn wenn Halloween kommt oder der Jahreswechsel, zieht er sich um. Zusammen bleiben sie unter einem Megabyte. Dein Handy muss also nichts Schwieriges rechnen, es zeigt ein Bild und dann ein anderes.

## Der Trick mit dem Drehen

Vierundzwanzig Bilder für einen ganzen Kreis, das ist alle fünfzehn Grad eins. Klingt nach einem Daumenkino mit zu wenig Seiten. Trotzdem fühlt es sich an, als hättest du etwas Schweres in der Hand, und das liegt am Loslassen.

Solange du ziehst, wechselt das Bild alle dreizehn Pixel. Lässt du los, merkt sich die Seite deinen Schwung. Der Kopf dreht weiter und wird mit jedem Moment ein paar Prozent langsamer, wie ein Kreisel auf Teppich. Kurz bevor er stehen bleibt, sucht er sich den kürzesten Weg nach vorn und schaut dich am Ende wieder an. Ein Schädel, der mit dem Hinterkopf zu dir stehen bleibt, wäre auch unhöflich.

Ob du drehen oder stupsen willst, entscheidet dein Finger. Bewegt er sich weniger als sieben Pixel, war es ein Stups. Dann hüpft die Figur, das erschrockene Gesicht erscheint für eine Dreiviertelsekunde, danach grinst sie. Vier Sätze hat sie dafür auf Lager. Beim fünften Mal fängt sie von vorn an.

![Der Player, in dem die Platte sich dreht](shot:player)

## Schlafen und nicken

Außerhalb der Startseite hat er richtige Aufgaben. Lädt eine Seite etwas länger, nickt er vor sich hin, mit 112 Schlägen pro Minute, ein gemütliches Tempo zum Warten. Geht etwas schief, erschrickt er mit dir. Und auf einer Seite, die es nicht gibt, steht er mit einer Lupe im Dunkeln und sucht.

Ist der Bot gerade nicht erreichbar, schläft er im Control Panel. Die vier Schlafbilder gehen dabei weich ineinander über, jedes liegt kurz über dem vorigen, und das ergibt den Atem. Ein Atemzug aus vier Fotos, mehr ist es nicht. Achte beim nächsten Mal auf die Schultern, die heben sich mit.

> **Totenkopf:** Ständiges Nicken ist schlecht für den Nacken. Zum Glück habe ich keinen.

## Wenn sich nichts bewegen soll

Manchen Menschen wird von Bewegung auf dem Bildschirm schwindlig, und viele Geräte haben dafür einen Schalter. Ist er an, nickt und atmet nichts mehr, du bekommst ein einzelnes ruhiges Bild. Drehen kannst du ihn trotzdem, er rollt nur nicht mehr aus. Denselben Schalter gibt es auch im [Konto](/account), falls du es nur hier ruhiger magst.

Außerdem lädt die Startseite zuerst nur ein Bild von ihm. Die anderen 23 Seiten kommen, sobald jemand nach ihm greift. Wer nie mit ihm spielt, hat sie auch nie heruntergeladen.

## Und die Bilder hier im Blog?

Die kommen aus demselben Skript. Der Tisch, die Lampe, das Mischpult und das alte Radio sind Gegenstände, die ebenfalls als kurze Programme vorliegen. Eine neue Szene heißt: Wandfarbe wählen, zwei Dinge auf den Tisch stellen, Kopf drehen, rechnen lassen.

![Der Totenkopf am Mischpult](scene:mixer)

Wer genau wissen will, womit wir sonst noch arbeiten, findet die Liste unter [Technik, die wir nutzen](/technik). Und wie sich der Totenkopf anhört, wenn er statt des Bots redet, stellst du im Control Panel unter „Name und Aussehen“ ein, beim Ton. Er ist dort nicht freundlicher als hier.
