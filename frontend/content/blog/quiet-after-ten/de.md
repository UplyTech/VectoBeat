# Ab zehn wird es leiser
Drei Einstellungen, mit denen der Abend von selbst zur Ruhe kommt. Die Nachbarn bekommen davon nichts mit, und das ist der Sinn.

Um halb neun ist laut genau richtig. Um elf ist dieselbe Lautstärke zu viel, nur merkt es keiner, weil sich alle langsam daran gewöhnt haben. Einer müsste herunterdrehen, und das macht erfahrungsgemäß niemand gern. Also soll es die Uhr tun.

![Der Totenkopf vor einer riesigen Uhr](scene:clock)

## 1. Ein guter Anfang

Der Startwert gilt immer, wenn der Bot in den Kanal kommt. Setz ihn etwas niedriger als dein Gefühl. Nach oben korrigiert jeder gern, nach unten kaum.

```command
/profile set-volume 50
```

## 2. Eine Regel mit Uhrzeit

Im [Control Panel](/control-panel) unter „Automatisierung“ gibt es den Bereich „Wenn, dann“. Leg dort an: Wenn es 22:00 Uhr ist, dann wird es leiser, auf 30, bis 6 Uhr. Das liest sich wie ein Satz und tut genau das.

Dreht danach jemand von Hand lauter, weil gerade das Lied des Abends läuft, darf er das. Die Regel streitet nicht. Gerechnet wird nach der Uhr in Deutschland, solange für deinen Server keine andere Zeitzone eingestellt ist.

![Eine Regel unter Automatisierung](shot:automation)

## 3. Ein anderer Klang

Leise allein löst das Nachbarproblem nur halb. Durch Wände kommt vor allem Bass. Im Player kannst du deshalb den Klang auf „Nacht“ stellen: weniger Tiefen, weichere Höhen. Du hörst weiterhin jedes Wort, und nebenan hört man nichts mehr.

## Und wenn nur einer schlafen will?

Dann lass die Einstellungen in Ruhe. Rechtsklick auf den Bot im Sprachkanal, Regler herunter, das gilt nur für ihn. Eine gemeinsame Lautstärke ist immer ein Kompromiss, die eigene nicht.

Auch die Musik selbst darf ruhiger werden. Wünscht sich irgendwann niemand mehr etwas, hilft eine zweite Regel: Wenn die Warteschlange leer ist, dann läuft die Stimmung „Entspannt“. Wer nicht so lange warten will, macht es von Hand:

```command
/mood chill
```

So endet der Abend nicht mit einem Knall, sondern läuft aus. Meistens merkt man es erst, wenn einer sagt, dass er jetzt wirklich ins Bett geht.
