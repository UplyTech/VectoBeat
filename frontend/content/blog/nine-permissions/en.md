# Nine permissions, nine reasons
What the bot may do on your server, why it needs that, and what it never asks for. Read along while you invite it.

Before a bot joins your server, Discord shows you a list with ticks. Most people click straight past it. Have a proper look for once. It tells you whether a bot only wants to play music or is asking for the keys to the house.

For VectoBeat there are nine lines:

| Permission | What for |
| --- | --- |
| View channels | Finding the voice channel you are in |
| Connect | Getting in |
| Speak | To Discord, music counts as speaking |
| Use voice activity | Otherwise push-to-talk channels cut the music off |
| Send messages | Showing what is playing |
| Send messages in threads | `/play` works there as well |
| Embed links | For the player with cover and buttons |
| Attach files | For exports you ask for yourself |
| Read message history | Updating its old message instead of sending a new one |

If one of them is missing, the bot can tell you which:

```command
/permissions
```

## What is not on the list

Administrator. Whenever a bot wants that one, ask why, because it allows everything. A music bot has no use for it. You won't find kicking members, managing roles or mentioning everyone on our list either.

There are two you can add if you like. To create a music channel for you, the bot needs "Manage Channels". To tidy up in it, it needs "Manage Messages" there. It only brings this up when you use the feature.

![Roles and rights in the Control Panel](shot:dj)

## Does it read along?

It checks whether a message starts with its character or its name, and drops it at once if it doesn't. You can turn off even that much. In the Control Panel, open "Name and look" and look for "Commands as a chat message". Slash commands keep working.

The full list, with a picture of the Discord window, is under [What the bot may do](/permissions). And if you want it gone, right-click its name and remove it like any member.
