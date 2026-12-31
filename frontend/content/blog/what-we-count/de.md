# Was wir zählen und was nicht
Die Statistik weiß, welches Lied bei euch am häufigsten läuft. Ob sie auch deinen Namen kennt, entscheidest du.

Eine Statistik ist erst einmal eine Strichliste. Lied läuft, Strich. Wer daraus lesen kann, dass Dienstage bei euch die wildesten Abende sind, hat Spaß daran. Unangenehm wird so eine Liste, wenn neben jedem Strich ein Name steht und niemand gefragt hat.

Deshalb haben wir sie in zwei Listen aufgeteilt. Eine ohne Namen, die immer mitläuft. Und eine mit Namen, die leer bleibt, bis du sie selbst aufschlägst.

![Statistik im Control Panel](shot:stats)

## Die Liste ohne Namen

Bei jedem Lied notiert der Bot für den Server Titel und Künstler, die Spielzeit und die Stunde. Daraus rechnet er Summen pro Tag und pro Monat. In der [Statistik](/control-panel) steht dann zum Beispiel, was am häufigsten lief und an welchem Wochentag am meisten los ist.

Wer das Lied hinzugefügt hat, steht in diesen Summen nicht. In der Ansicht heißt es dann „Alle anderen“. Du kannst dem Chef eures Servers also in die Augen sehen, wenn das Ergebnis lautet, dass zweiundvierzigmal dasselbe Weihnachtslied lief. Im August.

Eine Besonderheit: Ein Tag endet bei uns um sechs Uhr morgens. Was nachts um zwei läuft, gehört zum Abend davor. Für den Kalender ist das falsch, für euer Gedächtnis richtig.

## Die Liste mit Namen

Sie ist aus. Für jeden, auf jedem Server, von Anfang an. Willst du wissen, wie viele Lieder du selbst beigesteuert hast, schaltest du sie für dich ein:

```command
/privacy stats
```

Der Befehl fragt, was passieren soll. Es gibt vier Antworten.

| Du wählst | Was passiert |
| --- | --- |
| on | Ab jetzt zählen deine Lieder unter deinem Namen. Rückwirkend passiert nichts. |
| off | Schluss mit Zählen, und die bisherigen Zahlen werden sofort gelöscht. |
| show | Du siehst deine Wahl, das Datum und wie viele Lieder es pro Server sind. |
| delete | Wie off, und dazu verschwindest du aus allen Lied-Verläufen und deine Favoriten sind weg. |

Die Entscheidung gilt für alle Server zugleich. Du findest denselben Schalter auf der Website in der Statistik und in deinem [Konto](/account).

Warum überhaupt einschalten? Wegen der [Erfolge](/achievements) zum Beispiel. Die für Musik kann es nur geben, wenn jemand deine Lieder zählen darf. Auch in der Rangliste eures Servers tauchst du nur dann auf. Beides ist nett, und beides ist kein Grund, Leute zu drängen.

## Wo doch ein Name steht

Jetzt der ehrliche Teil. Es gibt eine Stelle, an der du ohne Zustimmung stehst, und das ist der Verlauf.

Dort liegen die letzten 500 Lieder eines Servers, und neben jedem steht, wer es hinzugefügt hat. Das braucht ihr im Alltag, denn „wer hat das ausgesucht?“ ist eine der häufigsten Fragen in einem Sprachkanal. Auch der Player zeigt es an. Sind 500 neuere Lieder gelaufen, fällt dein Eintrag hinten heraus. Willst du nicht so lange warten, nimmt dich „delete“ auf jedem Server sofort heraus.

![Der Verlauf mit den letzten Liedern](shot:history)

Sehen können den Verlauf die Leute, die Zugang zum Control Panel eures Servers haben.

## Wie lange was bleibt

| Was | Mit Bezug zu einer Person? | Wie lange |
| --- | --- | --- |
| Verlauf | Ja | Die letzten 500 Lieder |
| Summen pro Tag | Nein | 65 Tage |
| Summen pro Monat | Nein | Solange der Bot auf dem Server ist |
| Deine Lieder pro Tag | Nur wenn du zustimmst | 65 Tage |
| Deine Lieder pro Monat | Nur wenn du zustimmst | 400 Tage |

Aus einem fertigen Monat behalten wir die 200 meistgespielten Titel und Künstler. Der Rest wird vergessen, und das ist vermutlich ganz in eurem Sinn.

Verlässt der Bot euren Server, werden Verlauf und Statistik nach 30 Tagen gelöscht. Kommt er vorher zurück, ist noch alles da. So überlebt eure Statistik auch den Tag, an dem jemand aus Versehen den falschen Bot hinauswirft.

> **Totenkopf:** Ich habe auch einmal alles gezählt. Es waren 206 Knochen. Heute zähle ich bis eins.

## Was wir gar nicht erst wissen wollen

**Eure Gespräche.** Der Bot hört im Sprachkanal niemandem zu. Schaltest du „Leiser bei mehr Leuten“ ein, zählt er Köpfe, mehr nicht.

**Eure Nachrichten.** Damit Befehle wie `!play` funktionieren, bekommt der Bot Nachrichten zu sehen. Sieht eine nicht nach einem Befehl aus, wird sie sofort verworfen. Gespeichert wird keine. Wer das nicht möchte, schaltet Befehle als Chatnachricht im Control Panel ab und benutzt nur noch den Schrägstrich.

**Quizpunkte.** Die leben, bis das Quiz vorbei ist. Danach weiß der Bot nicht mehr, wer verloren hat.

**Begrüßungslieder.** Sie stehen in keinem Verlauf und in keiner Statistik.

## Und die Website?

Wie oft eine Seite angesehen wird, zählen wir nur, wenn du es im Hinweis am Anfang erlaubt hast. Statt deiner Adresse im Netz speichern wir einen Wert, der sich nicht einfach zurückverfolgen lässt. Erlaubst du es nicht, fehlt dir nichts. Dann sind unsere Zahlen eben etwas ungenau.

Die lange Fassung mit allen Einzelheiten steht in der [Datenschutzerklärung](/privacy). In deinem Konto kannst du unter „Datenschutz“ außerdem alles herunterladen, was mit dir zu tun hat, oder es löschen.

## Bilder ohne Gesichter

Zum Monatsende zeichnet euer Browser aus den Summen ein paar Bilder, die ihr herzeigen könnt: das erste Lied des Monats, eure Lieblinge, die lauteste Stunde. Darauf stehen Titel und Zahlen, aber keine Namen von Leuten. Auch dann nicht, wenn ihr alle zugestimmt habt. Ein Bild lässt sich weiterschicken, und eine Zustimmung reicht nicht bis in fremde Chats.

![Ein Rückblick in Bildern](shot:share)

## Drei Minuten, die sich lohnen

Tipp einmal `/privacy stats` und wähl „show“. Dann siehst du, was der Bot über dich weiß. Bei den meisten ist die Antwort ziemlich kurz.

Führst du selbst einen Server, schreib den Befehl in die Regeln oder an die Pinnwand. Ein Satz genügt: „Was der Bot über dich zählt, bestimmst du mit /privacy stats.“ Leute, die gefragt werden, sagen übrigens erstaunlich gern Ja.
