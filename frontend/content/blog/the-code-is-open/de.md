# Der Quellcode liegt offen
VectoBeat steht unter der Apache License 2.0. Ein Rundgang durch die Ordner, die Regeln für Änderungen und die Prüfungen davor.

Quellcode ist das Rezept eines Programms. Bei den meisten Bots bekommst du den Kuchen und musst glauben, was drin ist. Bei uns steht das Rezept unter einer offenen Lizenz. Was das heißt und wie das Projekt von innen aussieht, passt in einen Rundgang. Programmieren musst du dafür nicht können.

## Was die Lizenz erlaubt

Sie heißt Apache License 2.0 und ist ziemlich großzügig. Du darfst den Code benutzen, verändern und weitergeben, auch wenn du damit Geld verdienst. Dafür verlangt sie ein paar Dinge:

- Gibst du ihn weiter, liegt der Lizenztext bei.
- Geänderte Dateien bekommen einen Hinweis, dass du sie geändert hast.
- Die Vermerke zum Urheberrecht bleiben stehen, ebenso die Datei `NOTICE`.

Eine Garantie gibt es nicht. Läuft deine eigene Fassung in den Graben, ziehst du sie selbst wieder heraus. Name und Logo gehören auch nicht dazu. Du kannst also einen Bot auf unserem Code aufbauen, nur VectoBeat darf er nicht heißen.

## Zwei Hälften, ein Projekt

Im obersten Ordner liegen zwei große Teile nebeneinander.

| Ordner | Was drinsteckt | Sprache |
| --- | --- | --- |
| `bot` | Alles, was in Discord antwortet und Musik startet | Python |
| `frontend` | Website und Control Panel | TypeScript |
| `docs` | Erklärungen für Leute, die am Code arbeiten | Englisch |
| `scripts` | Kleine Helfer, zum Beispiel für die Befehlsliste | Verschieden |

Dazwischen liegt eine unscheinbare Datei namens `plan-capabilities.json`. Darin steht, was welcher Plan kann, etwa die 100 Lieder in der Warteschlange bei Free. Beide Hälften lesen dieselbe Datei. Stünde die Zahl an zwei Orten, wären es irgendwann zwei verschiedene Zahlen, und das Control Panel würde etwas versprechen, was der Bot nicht hält.

## Ein Befehl von innen

Such dir im Ordner `bot/src/commands` einen aus. Die Dateien sind nach Themen sortiert: Warteschlange, Quiz, Favoriten, Verbindung. Zu jedem Befehl gehören ein Name, ein Satz, der ihn beschreibt, und die Schritte, die er ausführt.

Diesen Satz kennst du schon. Er erscheint in Discord, sobald du einen Schrägstrich tippst:

```command
/shuffle
```

Aus denselben Sätzen baut ein Skript auch die Befehlsliste in den Unterlagen. Und `/help` holt sich seine Liste vom laufenden Bot. Kommt ein Befehl dazu, steht er also überall, ohne dass jemand daran denken muss.

![Die Liste der Befehle](shot:commands)

Was der Befehl eigentlich tut, steckt oft eine Etage tiefer, im Ordner `services`. Dort liegt zum Beispiel, wie ein Lied gesperrt wird oder was am Ende eines Abends passiert. Der Vorteil: Drückst du den Knopf im Browser statt den Befehl zu tippen, landen beide bei denselben Regeln.

## Bei dir zu Hause starten

Zum Mitlesen genügt ein Texteditor. Willst du den Bot selbst laufen lassen, brauchst du mehr Geduld als Können.

1. Leg in Discord eine eigene Anwendung mit einem Bot an. Er bekommt einen geheimen Schlüssel, den außer dir niemand sehen darf.
2. Installiere Python 3.12 für den Bot und Node 22 für die Website.
3. Besorg dir die drei Mitbewohner: MySQL als Datenbank, Redis als Kurzzeitgedächtnis und Lavalink für den Ton.
4. Kopiere die Datei `.env.example` zu `.env` und füll sie aus. Ein Skript sagt dir, was noch fehlt.

Die eine `.env` gilt für beide Hälften. Sie enthält Geheimnisse und gehört deshalb nie in eine Änderung, die du jemandem schickst.

![Der Totenkopf in der Werkstatt](scene:workshop)

## So wird aus deiner Idee eine Änderung

Am Anfang steht ein Gespräch. Schreib auf, was dich stört und wie es danach sein soll, bevor du drei Abende lang baust. Vielleicht arbeitet schon jemand daran, oder es gibt einen Grund, den man dem Code nicht ansieht.

Danach gilt: klein bleiben. Eine Änderung, die einen Fehler behebt, liest man in zehn Minuten. Eine, die nebenbei noch aufräumt und Farben tauscht, bleibt liegen, weil sich niemand herantraut.

Der erste Satz sagt, um welche Sorte es geht. `fix:` steht für eine Reparatur, `feat:` für etwas Neues, `docs:` für Text. Dazu beschreibst du, was vorher passiert ist und was jetzt passiert. Änderst du etwas, das man sieht, gehört ein Bild dazu.

Unser Formular fragt außerdem nach dem Risiko. Was könnte schlimmstenfalls kaputtgehen, und wie kommt man zurück? Diese Frage ist unbequem und findet mehr Fehler, als man denkt.

## Was vor einer Änderung geprüft wird

Bevor du sie abschickst, lässt du die Prüfungen auf deinem eigenen Rechner laufen. Es sind dieselben, die später auch unser Rechner macht.

| Prüfung | Was sie findet |
| --- | --- |
| Lint | Unsauberen oder verdächtigen Code |
| Typen | Eine Zahl, wo ein Text hingehört |
| Tests | Etwas, das gestern noch ging |
| Bauen | Eine Website, die sich nicht zusammensetzen lässt |
| Kompilieren | Python-Dateien mit Tippfehlern im Satzbau |

Für das Abspielen gibt es dazu ein Skript, das mit einem nachgebauten Lavalink einen kleinen Ablauf mit der Warteschlange durchspielt. Musik hört man dabei keine.

Dann liest ein Mensch. Kommt eine Änderung aus einer Kopie des Projekts, startet auf unserem Rechner vorher gar nichts automatisch. Fremder Code könnte dort sonst Schaden anrichten, bevor ihn jemand gesehen hat. Das kostet Zeit, und die nehmen wir uns.

Ist die Änderung aufgenommen, läuft alles noch einmal. Zusätzlich werden die fertigen Pakete gebaut, und ein Programm durchsucht die ganze Geschichte des Projekts nach versehentlich gespeicherten Passwörtern. Die ganze Geschichte deshalb, weil ein gelöschtes Passwort in einer alten Fassung immer noch lesbar ist.

> **Totenkopf:** Man darf mir in den Kopf schauen. Es ist nicht viel drin, aber es ist ordentlich beschriftet.

## Helfen, ohne zu programmieren

Auch der Text braucht Leute. Auf der Seite [Übersetzen](/translate) schlägst du bessere Sätze vor, in deiner Sprache und ohne eine einzige Datei zu öffnen. Unter [Ideen](/ideas) stimmst du ab, was als Nächstes wichtig ist, oder schreibst selbst etwas hin.

Fehlermeldungen helfen ebenfalls, wenn sie genau sind. „Geht nicht“ lässt sich schwer reparieren. „Ich habe zwei Lieder eingereiht, das erste übersprungen, und danach war Stille“ ist schon die halbe Arbeit.

![Der Totenkopf mit Post](scene:mail)

Eine Ausnahme gibt es. Findest du eine Sicherheitslücke, schreib sie bitte nicht öffentlich hin, sondern uns zuerst. Die Adresse steht bei den [Sicherheitsupdates](/security-patches), damit wir die Lücke schließen können, bevor jemand sie ausnutzt.

## Womit du anfangen könntest

Nimm einen Befehl, den du jeden Tag tippst, und such seine Datei. Lies nur die Beschreibung und die ersten zwanzig Zeilen. Du wirst nicht alles verstehen, aber Wörter wiederfinden, die du aus Discord kennst.

Oder fang bei den Tests an, sie liegen im Ordner `bot/tests`. Ein guter Test liest sich wie eine kurze Geschichte: Drei Leute sitzen im Kanal, zwei stimmen ab, das Lied wird übersprungen. Welche fremden Programme sonst noch mitspielen, steht unter [Technik, die wir nutzen](/technik).
