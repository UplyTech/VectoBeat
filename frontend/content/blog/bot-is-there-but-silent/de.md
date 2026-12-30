# Der Bot ist da, aber es ist still
Er sitzt im Kanal, der Titel läuft, und du hörst nichts. Vier Fragen führen fast immer zur Ursache.

Fang oben an und hör auf, sobald es wieder klingt. Die Reihenfolge ist nach Häufigkeit sortiert.

![Der Totenkopf neben einem riesigen Kopfhörer](scene:sound)

**1. Hören die anderen etwas?**

*Ja.* Dann liegt es an deinem Discord. Klick im Sprachkanal mit rechts auf den Bot, am Handy gedrückt halten, und sieh dir den Regler an. Den hat jeder für sich, und er steht gern mal auf null, weil man beim letzten Mal Ruhe wollte. Prüf danach das Ausgabegerät in den Einstellungen.

*Nein.* Weiter zu Frage 2.

**2. Darf er sprechen?**

Für Discord ist Musik Sprechen. Fehlt das Recht in diesem einen Kanal, bleibt der Bot stumm, auch wenn es auf dem restlichen Server stimmt. Der Befehl sagt dir genau, was fehlt:

```command
/permissions
```

Rechte änderst du in Discord unter „Kanal bearbeiten“. Bei Bühnenkanälen muss er außerdem Sprecher sein.

**3. Wie laut ist er eingestellt?**

```command
/volume 100
```

Hört ihr jetzt etwas, stand er auf null oder sehr weit unten. Stell den Startwert gleich mit ein, sonst habt ihr morgen dasselbe.

```command
/profile set-volume 50
```

**4. Hilft ein Neustart?**

Schick ihn hinaus und hol ihn mit dem nächsten `/play` wieder herein. Klingt nach dem ältesten Trick der Welt und ist es auch.

```command
/disconnect
```

![Lautstärke und Pause im Player](shot:player)

## Immer noch nichts?

Schau auf die [Statusseite](/status). Steht dort eine Störung, liegt es an uns, und du kannst dich zurücklehnen.

Ist alles grün, brauchen wir einen Hinweis. Geh in den Kanal, in dem es still ist, und tipp:

```command
/voiceinfo
```

Kopier die Ausgabe in ein Ticket beim [Support](/support-desk). Da stehen Verbindung und Rechte drin, und wir müssen nicht dreimal nachfragen.

**Es stockt nur?** Dann ist es kein Fall für diese Liste. Ändere in Discord unter „Kanal bearbeiten“ die Region des Sprachkanals. Trifft es nur eine Person, ist es deren Leitung.
