# Neun Rechte, neun Gründe
Was der Bot auf deinem Server darf, wofür er es braucht und wonach er nie fragt. Zum Mitlesen beim Einladen.

Bevor ein Bot auf deinen Server kommt, zeigt Discord eine Liste mit Häkchen. Die meisten klicken sie weg. Lies sie ruhig einmal, denn an ihr erkennst du, ob ein Bot nur Musik machen will oder gleich den Hausschlüssel verlangt.

Bei VectoBeat stehen dort neun Zeilen:

| Recht | Wofür |
| --- | --- |
| Kanäle ansehen | Er findet den Sprachkanal, in dem du sitzt |
| Verbinden | Er kommt hinein |
| Sprechen | Musik zählt für Discord als Sprechen |
| Sprachaktivierung | Kanäle mit Push-to-Talk würgen die Musik sonst ab |
| Nachrichten senden | Er zeigt, was läuft |
| In Threads schreiben | `/play` klappt auch dort |
| Links einbetten | Für den Player mit Cover und Knöpfen |
| Dateien anhängen | Für Exporte, die du selbst anforderst |
| Nachrichtenverlauf lesen | Er aktualisiert seine alte Nachricht, statt eine neue zu schicken |

Fehlt eins davon, sagt er dir welches:

```command
/permissions
```

## Was nicht auf der Liste steht

Administrator. Das ist das Recht, bei dem du bei jedem Bot nachfragen solltest, denn wer es hat, darf alles. Ein Musikbot braucht es nicht. Auch Leute kicken, Rollen verwalten oder alle erwähnen kommt bei uns nicht vor.

Zwei Dinge kannst du freiwillig dazugeben. Soll er selbst einen Musikkanal anlegen, braucht er dafür „Kanäle verwalten“. Soll er in diesem Kanal aufräumen, braucht er dort „Nachrichten verwalten“. Beides fragt er erst, wenn du die Funktion benutzt.

![Rollen und Rechte im Control Panel](shot:dj)

## Liest er mit?

Er schaut, ob eine Nachricht mit seinem Zeichen oder seinem Namen beginnt. Wenn nicht, lässt er sie sofort fallen. Selbst das kannst du abschalten: im Control Panel unter „Name und Aussehen“ bei „Befehle als Chatnachricht“. Schrägstrich-Befehle gehen weiterhin.

Die ganze Liste mit einem Bild vom Discord-Fenster steht unter [Was der Bot darf](/permissions). Und wenn du ihn wieder loswerden willst: Rechtsklick auf seinen Namen, entfernen.
