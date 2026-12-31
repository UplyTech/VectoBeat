# The bot is there, but it is silent
It sits in the channel, the title moves along, and you hear nothing. Four questions lead to the cause almost every time.

Start at the top and stop as soon as there is sound. The most frequent causes come first.

![The skull next to a giant pair of headphones](scene:sound)

**1. Can the others hear it?**

*Yes.* Then it is your Discord. Right-click the bot in the voice channel, or hold it on a phone, and look at the slider. Everybody has their own, and it may well be at zero because you wanted peace last time. After that, check the output device in your settings.

*No.* Go to question 2.

**2. May it speak?**

Discord treats music as speech. If the permission is missing in this one channel, the bot stays mute, even when it's fine everywhere else on the server. This command names what is missing:

```command
/permissions
```

You change permissions in Discord under "Edit channel". In a stage channel the bot also has to be a speaker.

**3. How loud is it set?**

```command
/volume 100
```

If you hear something now, it was at zero or close to it. Set the starting volume while you are at it, or you will be back here tomorrow.

```command
/profile set-volume 50
```

**4. Does starting over help?**

Send it out and bring it back with your next `/play`. Yes, that is the oldest trick in the book.

```command
/disconnect
```

![Volume and pause in the player](shot:player)

## Still nothing?

Look at the [status page](/status). If it reports a fault, the problem is on our side and you can lean back.

If everything is green, we need a clue. Join the silent channel and type:

```command
/voiceinfo
```

Copy the output into a ticket at [support](/support-desk). It contains the connection and the permissions, which saves you three rounds of questions.

**It only stutters?** That's a different problem. Change the region of the voice channel in Discord, under "Edit channel". If it only affects one person, it is their connection.
