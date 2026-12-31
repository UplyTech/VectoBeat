# Time to tidy up
Twenty minutes, twice a year, and your server knows again who may do what. A list to tick off.

Servers gather dust. There is a playlist called "test2", three of the DJs haven't written a word since summer, and people are discussing winter tyres in the music channel. None of it is a disaster. It just lies around until somebody trips.

## 5 minutes: playlists

```command
/playlist list
```

If nobody remembers what is behind a name, listen for a moment. Then keep it, or let it go with `/playlist delete`. Of two lists that are nearly the same, one is enough. On a Free server you have nothing saved, so you are already done here.

![Playlists in the Control Panel](shot:playlists)

## 5 minutes: who may do what

```command
/dj show
```

This shows your DJ roles and what was done last. If a role turns up that exists for something else entirely, take it out with `/dj remove-role`. Next, go through the members of the remaining ones in Discord. Someone who has been away for ages can lose the role, but send them a friendly message first.

Then open "Team" in the Control Panel. The people listed there can use the player in the browser, and nothing in Discord gives that away. It makes them easy to forget.

## 5 minutes: channels and rights

Type this in the channel where you use the bot most:

```command
/permissions
```

It names whatever is missing. The opposite happens too: perhaps the bot was once made an administrator because it was quicker. Take that back. [This page](/permissions) lists what it needs and why.

## 5 minutes: odds and ends

- Is the starting volume still right? `/profile show` tells you.
- Are there rules under "Automation" that nobody understands any more? Switch them off now, delete them in a month.
- Does an API key exist that no device uses? Remove it.
- Is there a pinned guide for a bot that moved out long ago?

Put the next date in your calendar while you are at it. The weekend when the clocks change is a good one, since you will be walking around adjusting things anyway.
