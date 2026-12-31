# Der erste Musikabend auf deinem Server
Ein Ablauf mit Uhrzeiten, vom Termin bis zum letzten Lied. Du brauchst einen Sprachkanal und niemanden, der sich auskennt.

**Am Tag vorher.** Tippe in Discord auf den Namen deines Servers und dann auf „Event erstellen“. Wähl den Sprachkanal, schreib „Musik, jeder bringt was mit“ dazu, fertig. Wer Interesse anklickt, bekommt von Discord eine Erinnerung.

**19:50.** Du bist als Erster da. Stell die Lautstärke so ein, dass man noch reden kann. 50 ist ein guter Anfang.

```command
/volume 50
```

Kommt eine Antwort, dass der Bot in keinem Sprachkanal ist? Dann starte erst die Musik, danach klappt es.

**20:00.** Drei Leute sitzen da und keiner will das erste Lied aussuchen. Nimm es ihnen ab:

```command
/mood
```

Ohne weitere Angabe wählt der Bot etwas, das zur Uhrzeit passt. Damit ist die Stille weg, und Wünsche kommen von allein.

![Der Totenkopf auf dem Sofa, Popcorn in Reichweite](scene:sofa)

**20:20.** Jetzt sagst du den einen Satz, der den Abend trägt: „Schreibt /play und dann ein Lied.“ Jeder neue Wunsch kommt hinten an die Warteschlange.

**21:00.** Wenn einer sieben Lieder am Stück eingereiht hat, zieh ein paar davon nach hinten. Im [Control Panel](/control-panel) geht das mit der Maus, in Discord mit `/move`.

![Warteschlange im Player](shot:player)

**21:30.** Zeit für eine kurze Runde Quiz. Acht Fragen dauern keine vier Minuten, und danach geht die Musik da weiter, wo sie war.

**22:30.** Kündige das letzte Lied an, bevor es läuft. Wer „noch eins“ ruft, darf es aussuchen. Beendest du den Abend mit `/stop`, schreibt der Bot eine kleine Zusammenfassung, sobald mindestens fünf Lieder gelaufen sind.

Alles hier geht im kostenlosen Plan. Den Abend als Playlist zu behalten gehört zu [Starter](/pricing).
