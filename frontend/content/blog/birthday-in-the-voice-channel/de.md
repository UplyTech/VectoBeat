# Geburtstag im Sprachkanal
Eine Party für jemanden, der weit weg wohnt. Mit Vorbereitung, Überraschung und einem Quiz, das nur ihr spielen könnt.

Dein Freund wird dreißig und wohnt sechs Stunden mit dem Zug entfernt. Auf dem Bildschirm steht ein Chat, in dem alle „Alles Gute“ mit einem Kuchen schreiben. Das ist nett und nach vier Minuten vorbei. Eine richtige Feier geht auch auf Discord, sie braucht nur jemanden, der sie vorbereitet. Heute bist du das.

![Vier Freunde mit Kopfhörern auf dem Sofa](scene:crowd)

## Eine Woche vorher: die Lieder sammeln

Schreib allen Gästen einzeln, und zwar mit einer einzigen Frage: „Welches Lied erinnert dich an ihn, und warum?“ Nicht in die Gruppe, sonst schreibt der Zweite ab. Du willst Geschichten und bekommst dafür Lieder, die sonst niemand kennt: das aus dem kaputten Auto, das vom Abiball, das, bei dem er mal eingeschlafen ist.

Notier zu jedem Lied einen Satz. Zehn bis fünfzehn sind genug. Schickt dir jemand drei, nimm das mit der besten Geschichte.

Sammle dann die Links in einer öffentlichen Playlist bei einem Musikdienst. So musst du am Abend nur eine Zeile einfügen. Überleg dir auch die Reihenfolge: Die lustigen Geschichten nach vorn, die eine, bei der jemand schlucken muss, ins letzte Drittel. Kontrollier jedes Lied kurz, damit dir keine Karaokefassung dazwischenrutscht.

## Einen Tag vorher: der Raum

Leg einen eigenen Sprachkanal an, in den am Anfang nur die Gäste kommen, und einen Textkanal daneben. Die Überraschung lebt davon, dass er nicht zufällig hereinschaut. Lade alle eine halbe Stunde früher ein als ihn. Eine Viertelstunde davon geht dafür drauf, dass jemand sein Mikrofon sucht.

Prüfe einmal, ob der Bot in dem neuen Kanal alles darf. Neue Kanäle haben eigene Rechte, und Stille ist ein schlechtes Geschenk.

```command
/permissions
```

## 19:30, die Gäste kommen an

Leise Musik, damit niemand in ein Loch spricht.

```command
/mood chill
```

Klärt jetzt drei Dinge: Wer holt ihn, mit welcher Ausrede, und welches Lied läuft, wenn er den Kanal betritt. Nimm eins mit einem Anfang, den man sofort erkennt. Füg es hinzu, überspring alles, was davor noch steht, und halt es in der ersten Sekunde an:

```command
/pause
```

Sobald er im Kanal ist, drückst du auf Weiter. Schalte dich kurz vorher stumm, denn alle werden gleichzeitig schreien.

![Der Player mit Pause und Weiter](shot:player)

## 20:00, der Moment

Lass das Lied ganz laufen. Der Drang, sofort weiterzumachen, ist groß, aber er sitzt gerade da und weiß nicht, wohin mit seinem Gesicht. Drei Minuten sind dafür genau richtig.

Danach darf er sich etwas wünschen. Als Geburtstagskind bekommt er für den Abend eine DJ-Rolle, das kostet dich zehn Sekunden und wirkt wie eine Krone.

```command
/dj add-role
```

Nimm ihm die Rolle morgen wieder weg. Oder lass sie ihm.

## 20:20, eure Lieder

Jetzt kommt die Liste vom Anfang der Woche. Leer zuerst mit `/clear` die Warteschlange, sonst steht noch die ruhige Musik vom Empfang davor. Das laufende Lied spielt dabei weiter. Setz dann den Link hinter `/play`. Bei jedem Lied schaltet sich die Person frei, die es ausgesucht hat, und erzählt ihren Satz dazu, während die ersten Takte laufen. Dreh dafür etwas herunter, dann muss keiner gegen die Musik anreden.

```command
/volume 35
```

Rechne pro Lied mit fünf Minuten. Bei zwölf Liedern ist das eine Stunde, und die ist der eigentliche Kern des Abends. Wenn eine Geschichte die nächste auslöst, halt an und lass sie laufen. Niemand hat je gesagt: Das Schönste am Geburtstag war, dass wir im Zeitplan geblieben sind. Ein paar Lieder dürfen am Ende ruhig übrig bleiben.

## 21:30, das Quiz über ihn

Das Quiz des Bots spielt Lieder an und gibt vier Titel zur Wahl. Mit einer gespeicherten Playlist nimmt es genau eure Lieder, dann gewinnt, wer vorhin zugehört hat. Dafür braucht der Server [Starter](/pricing).

```command
/quiz start playlist:geburtstag
```

Ohne Plan geht es von Hand, und das ist fast noch lustiger. Du liest den Satz vor, den jemand zu seinem Lied geschrieben hat, ohne Namen. Die anderen raten, von wem er stammt. Das Geburtstagskind rät mit und liegt garantiert daneben.

![Quizfrage im Chat](shot:quiz)

## 22:15, der Kuchen

Ja, wirklich. Bitte alle Gäste vorher, sich ein Stück irgendwas hinzustellen. Kameras an, einer zündet eine Kerze an, alle anderen pusten. Wer keine Kamera hat, macht das Geräusch. Gesungen wird ohne Rücksicht auf den Takt, denn über das Internet kommen eure Stimmen sowieso nacheinander an. Es klingt wie ein Kanon, den niemand geplant hat. Dreh die Musik für diesen Moment ganz aus.

Wer ein Ständchen vorher aufgenommen hat, kann es jetzt einfach abspielen. Der Bot nimmt Tondateien an, zum Beispiel MP3 oder WAV:

```command
/playfile
```

## Ab 22:30, Party

Der offizielle Teil ist vorbei. Lautstärke hoch, jeder legt nach, was er will. Zwei Einstellungen im [Control Panel](/control-panel) lohnen sich bei vielen Gästen: „Abwechseln“, damit jeder reihum drankommt, und die Partyansicht für alle, die einen Fernseher in der Nähe haben.

Hat jemand wirklich gar nichts beigetragen, frag ihn direkt nach dem schlimmsten Lied, das er kennt. Das taut jeden auf.

Gehen die Ersten schlafen, lass das Lied vom Anfang noch einmal laufen. Dann hat der Abend einen Rahmen, und du hast ein Zeichen, dass ab jetzt niemand mehr bleiben muss.

## Was bleibt

| Andenken | Wie | Plan |
| --- | --- | --- |
| Die Liste des Abends | Im Control Panel unter „Verlauf“ nachsehen | Free |
| Der Abend als Playlist | Knopf unter der Zusammenfassung oder im Verlauf | Starter |
| Die Geschichten | Deine Notizen in den Textkanal stellen | Free |

![Der Verlauf mit den Liedern des Abends](shot:history)

Das dritte ist das Beste. Schick sie ihm am nächsten Morgen, Lied für Lied, mit dem Satz darunter. Und wenn in einem Jahr wieder alle „Alles Gute“ schreiben, weiß er noch, wer bei welchem Lied an ihn denkt.

> **Totenkopf:** Ich feiere meinen Todestag. Es ist im Grunde dasselbe, nur ohne Kerzen.
