# Einmal aufräumen, bitte
Zweimal im Jahr zwanzig Minuten, und dein Server weiß wieder, wer was darf. Eine Liste zum Abhaken.

Server setzen Staub an. Da liegt eine Playlist namens „test2“, drei DJs haben seit dem Sommer nichts mehr geschrieben, und im Musikkanal diskutieren Leute über Reifenwechsel. Schlimm ist nichts davon. Es steht nur im Weg.

## 5 Minuten: Playlists

```command
/playlist list
```

Kann sich bei einem Namen niemand erinnern, was drin ist, hör kurz hinein. Danach behalten oder mit `/playlist delete` weg damit. Von zwei Listen, die fast gleich sind, reicht eine. Hast du nichts gespeichert, weil euer Server Free nutzt, bist du hier schon fertig.

![Playlists im Control Panel](shot:playlists)

## 5 Minuten: Wer darf was?

```command
/dj show
```

Du siehst die DJ-Rollen und die letzten Aktionen. Taucht eine Rolle auf, die es für etwas ganz anderes gibt, nimm sie mit `/dj remove-role` heraus. Geh danach in Discord die Mitglieder der übrigen durch. Wer lange nicht da war, verliert die Rolle, aber bitte mit einer netten Nachricht statt still und heimlich.

Schau auch ins Control Panel unter „Team“. Dort stehen Leute, die den Player im Browser bedienen dürfen, ohne dass man es ihnen in Discord ansieht. Genau deshalb vergisst man sie.

## 5 Minuten: Kanäle und Rechte

Tipp das hier in dem Kanal, in dem ihr den Bot meistens benutzt:

```command
/permissions
```

Der Bot nennt, was ihm fehlt. Hat er umgekehrt mehr Rechte als nötig, etwa „Administrator“, weil es damals schneller ging, nimm sie ihm wieder ab. Welche er wirklich braucht und wofür, steht [auf dieser Seite](/permissions).

## 5 Minuten: der Rest

- Passt die Lautstärke beim Start noch? `/profile show` verrät sie.
- Gibt es Regeln unter „Automatisierung“, die niemand mehr versteht? Schalte sie erst aus und lösch sie einen Monat später.
- Liegt ein API-Schlüssel herum, den kein Gerät mehr benutzt? Weg damit.
- Hängt an der Pinnwand eine Anleitung für einen Bot, der längst ausgezogen ist?

Trag dir den nächsten Termin gleich ein. Die Zeitumstellung ist dafür praktisch, da läuft man sowieso durch die Wohnung und stellt Dinge um.
