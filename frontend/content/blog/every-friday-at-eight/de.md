# Jeden Freitag um acht
Der Bot kommt, die Playlist startet, und niemand musste daran denken. Wie der Zeitplan funktioniert und was er höflich bleiben lässt.

Feste Abende scheitern selten an der Lust. Sie scheitern an der Frage, wer anfängt. Um acht sind vier Leute im Kanal, alle warten auf den Fünften, der sonst immer die Musik macht, und der steht im Stau.

Mit [Pro](/pricing) kann das eine Einstellung übernehmen. Dieser Artikel dreht sich um den Zeitplan im Control Panel, und der gehört komplett zu diesem Plan. Weiter unten steht, wie weit du ohne ihn kommst.

![Der Zeitplan im Control Panel](shot:schedule)

## Der erste Eintrag

Bevor du loslegst, brauchst du eine gespeicherte Playlist, denn nur solche kann der Zeitplan spielen. Nimm für den Anfang eine, die ihr sowieso schon mögt. Vom letzten guten Abend zum Beispiel:

```command
/playlist save freitag
```

Dann öffnest du im [Control Panel](/control-panel) den „Zeitplan“ und drückst auf „Neuer Eintrag“. Es sind fünf Fragen.

1. **Welche Playlist?** Freitag.
2. **Welcher Sprachkanal?** Der, in dem ihr euch trefft.
3. **An welchen Tagen?** Nur Freitag, oder gleich mehrere.
4. **Um wie viel Uhr?** Acht.
5. **Soll vorher jemand Bescheid sagen?** Dazu gleich.

Speichern, fertig. Der Eintrag gilt jede Woche, bis du ihn ausschaltest oder löschst. Fahrt ihr in den Urlaub, schalt ihn auf „pausiert“. Das ist besser als löschen, weil du ihn danach nicht neu bauen musst.

## Was um acht passiert

Der Bot betritt den Kanal und legt die Playlist auf. Ist gerade niemand da, kommt er trotzdem, macht dann aber Pause und wartet. Wird es auch in den nächsten Minuten nicht voller, geht er wieder. Beleidigt ist er nicht.

Sitzt er zu der Zeit schon in einem anderen Kanal und spielt dort, reißt er den Leuten nicht die Musik weg. Höflichkeit geht vor Pünktlichkeit. Plant also nicht zwei Dinge für denselben Moment, denn der Bot kann immer nur an einem Ort sein.

Und wenn er um Punkt acht gerade neu startet? Zwei Minuten lang holt er den Start nach. Danach gilt der Termin als verpasst, damit nicht um halb zehn plötzlich die Eröffnungsmusik losgeht.

## Die Erinnerung

Auf Wunsch schreibt der Bot vorher in einen Textkanal. Zwischen fünf Minuten und zwei Stunden Vorlauf steht zur Auswahl. Das sieht ungefähr so aus:

„**Freitag** startet in 15 Minuten in Wohnzimmer, um 20:00.“

Die Uhrzeit in dieser Nachricht rechnet Discord für jeden um. Wer in Lissabon sitzt, liest 19:00. Ihr müsst also niemandem mehr erklären, was „acht deutscher Zeit“ bedeutet.

Fünfzehn Minuten sind ein guter Wert. Bei zwei Stunden vergessen es alle wieder, und bei fünf Minuten sitzt noch jemand in der Badewanne.

Zusätzlich kann sich jeder das Handy selbst wecken lassen. Im [Konto](/account) unter „Mitteilungen“ gibt es „Ein Abend beginnt“. Das entscheidet jede Person für sich, und es kostet sie nichts.

![Das Control Panel am Handy](shot:phone)

## Eine Woche, die sich selbst betreut

Ein Eintrag ist nett, mehrere ergeben einen Rhythmus. Platz ist für 25. So könnte die Woche auf einem Server aussehen, auf dem gelernt und gefeiert wird:

| Wann | Playlist | Wo | Wozu |
| --- | --- | --- | --- |
| Montag bis Donnerstag, 16:00 | Konzentration | Lernraum | Hausaufgaben, leise |
| Mittwoch, 19:30 | Neues | Wohnzimmer | Alle hören, was in der Woche dazukam |
| Freitag, 20:00 | Freitag | Wohnzimmer | Der eigentliche Abend |
| Sonntag, 10:30 | Frühstück | Küche | Langsam wach werden |

Mach nicht alles auf einmal. Fang mit dem Freitag an und nimm erst dann etwas dazu, wenn jemand danach fragt. Ein Raum, in dem viermal pro Woche Musik für niemanden startet, wirkt leerer als einer ohne.

## Nachts leiser

Auf derselben Seite liegt eine zweite Hilfe. Bei „Nachts leiser“ wählst du, von wann bis wann und wie laut. Der Bot dreht zu Beginn herunter und am Morgen wieder auf. Stellt in der Zwischenzeit jemand von Hand etwas anderes ein, bleibt es dabei. Wer um drei Uhr nachts wirklich laut hören will, hat das schließlich so entschieden.

Damit das alles zur richtigen Stunde passiert, stell oben die Zeitzone deines Servers ein. Sie gilt für alle Einträge zusammen. Auch die Umstellung auf Sommerzeit ist geregelt: Acht Uhr bleibt acht Uhr.

> **Totenkopf:** Ich war noch nie zu spät. Ich war auch noch nie eingeladen, das hilft.

## Wenn ihr mit Events arbeitet

Vielleicht legt ihr eure Abende schon in Discord als Event an, mit Bild und „Interessiert“-Knopf. Dann musst du nichts doppelt eintragen. Schalt „Zu Server-Events mitkommen“ ein. Sobald ein Event in einem Sprachkanal beginnt, kommt der Bot dazu, auch wenn jemand es ein paar Minuten früher startet. Du legst fest, ob er gleich eine Playlist mitbringt oder still wartet, bis sich jemand etwas wünscht.

Für einmalige Abende ist das der bequemere Weg. Der Zeitplan ist für alles, was sich wiederholt.

## Was schiefgehen kann

**Die Playlist wurde gelöscht.** Dann steht am Eintrag, dass es sie nicht mehr gibt, dazu ein Knopf zum Beheben. Benennst du sie bloß um, merkt sich der Zeitplan den neuen Namen von selbst.

**Der Kanal ist weg.** Auch das zeigt der Eintrag an. Such einen anderen aus, und es geht weiter.

**Der Bot kommt, aber man hört nichts.** Neue Kanäle haben oft eigene Rechte. Stell dich hinein und frag nach:

```command
/permissions
```

**Nach einer Stunde ist Schluss.** Die Playlist war zu Ende. Bei vier Minuten pro Lied brauchst du für drei Stunden etwa 45 Lieder. Oder du schaltest zusätzlich die Vorschläge ein, dann sucht der Bot nach dem letzten Lied selbst weiter. Auch die gehören zu Pro.

![Playlists im Control Panel](shot:playlists)

## Und ohne Pro?

Dann übernimmt Discord die Erinnerung und ein Mensch den Start. Leg ein Event an, das sich jede Woche wiederholt, und bestimm zwei Leute, die abwechselnd anfangen. Eine Zeile reicht:

```command
/mood party
```

Regeln mit Uhrzeit gibt es in jedem Plan. Sie wirken aber nur, solange der Bot schon im Kanal sitzt, und sie starten keine Musik, während welche läuft. Zum Leiserwerden am Abend sind sie gut geeignet. Zum Eröffnen eher nicht.

## Der wichtigste Handgriff

Schau nach drei Wochen in den Verlauf. Welche Lieder wurden jeden Freitag übersprungen? Nimm sie heraus. Welche hat jemand am Abend selbst nachgelegt? Die gehören hinein. Eine Playlist, die sich ein wenig verändert, bleibt ein Abend. Eine, die immer gleich ist, wird zur Pausenmusik im Supermarkt.

Alle Einzelheiten stehen kurz auf der [Seite zum Zeitplan](/features/schedule).
