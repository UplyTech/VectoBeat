# Der Liedtitel im Stream
Cover, Titel und Künstler unten im Bild, ohne dass du etwas abtippst. Einrichten dauert so lange wie ein Lied.

„Wie heißt das Lied?“ Wer streamt, liest diesen Satz öfter als den eigenen Namen. Mit der Einblendung steht die Antwort schon im Bild, bevor jemand fragt. Sie ist kostenlos.

## In drei Handgriffen

1. Öffne im [Control Panel](/control-panel) in den Einstellungen „Verbindungen“ und drück bei der Einblendung auf „Adresse erstellen“.
2. Geh in OBS bei den Quellen auf das Plus und nimm „Browser“.
3. Füg die Adresse ein, Breite 800, Höhe 160. Zieh das Feld dahin, wo es nichts Wichtiges verdeckt.

Zum Testen reicht irgendein Lied:

```command
/play
```

Nach ein paar Sekunden schiebt sich der Titel ins Bild. Darunter läuft ein schmaler Balken mit, der zeigt, wie weit das Lied schon ist. Spielt nichts, ist auch nichts zu sehen, der Grund bleibt durchsichtig.

![Einstellungen für das Aussehen](shot:look)

## Kleine Varianten

Dein Gesicht sitzt links unten? Dann muss der Titel auf die andere Seite. Das regelst du mit einem Zusatz am Ende der Adresse.

| Zusatz | Wirkung |
| --- | --- |
| `?side=right` | Steht rechts |
| `?cover=0` | Ohne Bild |
| `?side=right&cover=0` | Beides |

Sehr lange Titel werden am Ende abgeschnitten. Bei klassischer Musik mit Opuszahl und Tonart fehlt dann schon einmal der dritte Satz.

## Behalte die Adresse für dich

Sie funktioniert ohne Anmeldung, sonst könnte OBS sie nicht laden. Wer sie kennt, sieht also ebenfalls, was bei euch läuft. Steuern lässt sich damit nichts. Ist sie trotzdem einmal im Bild gelandet, drück auf „Neue Adresse“ und trag die neue in OBS ein. Die alte ist dann tot.

## Was die Einblendung nicht regelt

Sie zeigt einen Titel an, eine Erlaubnis ist das nicht. Ob du ein Lied im Stream spielen darfst, hängt vom Lied ab. Für Musik, die ihre Urheber dafür freigegeben haben, gibt es unter „Klang und Warteschlange“ den Streamer-Modus.

Direkt darüber findest du bei „Verbindungen“ noch Twitch. Damit schreibt dein Konto jedes neue Lied in den Chat, für alle, die das Bild gerade klein gemacht haben.
