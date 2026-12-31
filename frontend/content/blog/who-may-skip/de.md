# Wer darf hier eigentlich überspringen?
Drei Wege, einen davon stellst du in zwei Minuten ein: alle, eine Abstimmung oder nur die DJs.

Frisch eingeladen macht VectoBeat keine Unterschiede. Jeder im Kanal darf überspringen, stoppen und die Warteschlange leeren. Zu fünft ist das herrlich. Zu fünfzigst hört ihr irgendwann nur noch Anfänge.

| Wer ist da? | Was passt | Wie |
| --- | --- | --- |
| Eine feste Runde unter Freunden | Alle dürfen alles | Nichts ändern |
| Ein offener Kanal mit wechselnden Leuten | Abstimmung | `/voteskip` benutzen |
| Ein großer Abend mit Programm | Nur DJs | Eine DJ-Rolle festlegen |

## Die Abstimmung

Sie ist sofort da, du musst sie nicht einschalten. Einer tippt `/voteskip`, die anderen drücken auf den Knopf darunter. Sobald mehr als die Hälfte der Zuhörer dafür ist, kommt das nächste Lied. Bots zählen nicht mit, und wer den Kanal verlässt, nimmt seine Stimme mit.

Solange daneben noch jeder `/skip` benutzen darf, ist das eine freundliche Geste und keine Regel. Zur Regel wird es im Control Panel unter „Rechte und DJs“: Stell „Lieder überspringen“ auf „Abstimmung“, dann zählt auch `/skip` nur noch als eine Stimme.

![Rechte und DJ-Rollen im Control Panel](shot:dj)

## Die DJ-Rolle

Nimm eine Rolle, die es auf deinem Server schon gibt, oder leg in Discord eine neue an. Dann tippst du das hier und wählst sie aus:

```command
/dj add-role
```

Ab jetzt darf nur diese Rolle überspringen, stoppen, sortieren und die Lautstärke ändern. Lieder hinzufügen darf weiterhin jeder. Du selbst musst dir die Rolle nicht geben, denn wer den Server verwaltet, darf immer alles.

Mit `/dj show` siehst du, wer zuletzt was gedrückt hat. Das beendet Diskussionen erstaunlich schnell. Und falls es dir doch zu streng wird: `/dj clear` nimmt alle DJ-Rollen wieder weg.

Ausführlicher steht es in der [Anleitung zur DJ-Rolle](/guide/dj-role).
