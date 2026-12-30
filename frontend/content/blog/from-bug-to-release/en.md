# From a bug to a new version
A song misbehaves, somebody writes it down, and one day it is fixed. A look at every stop on the road between those two points.

Picture a bug. You use `/timeshift` to jump to a spot in a song, and the bot lands at the beginning instead. One just like that is in our changelog, under the things that have been fixed. A long road leads from "that's odd, it used to work" to that single line. Let's walk it once.

## Stop 1: somebody speaks up

Bugs don't report themselves, at least not the quiet ones. A program that crashes usually leaves a trace. One that calmly does the wrong thing is only noticed by the person in front of it.

The shortest way to us is inside Discord:

```command
/ticket
```

You get the answer as a private message. In the browser, the [support page](/support-desk) does the same. Have a look at the [status page](/status) first, though. If everything is down, we probably know.

Our form for bugs has four questions in it that are just as useful in a ticket:

1. What happened?
2. What did you do before that, step by step?
3. What did you expect?
4. Did it ever work?

The second one matters most. A bug that can be repeated is half caught. The fourth saves time, because if it worked last week, the search begins with everything that has changed since.

![The skull with some post](scene:mail)

## Stop 2: how bad is it?

Bugs have to queue as well, and some may go ahead of others. There are four levels.

| Level | Example |
| --- | --- |
| Critical | Nothing works, or data is at risk |
| High | An important feature fails on many servers |
| Medium | It works, but wrongly or with a limp |
| Low | A typo, a crooked button |

Our jump to the beginning would probably count as medium. There is music, only from the wrong place. That is still annoying, above all with long intros.

## Stop 3: do it again

Now the bug is set off on purpose. If that fails, there will be questions. It might depend on the plan, on a setting or on the source the song came from.

For some situations there is a script that needs no real music. It puts two invented songs into a queue, starts the first, skips it and checks whether the second one is really up next. That takes seconds and wakes no neighbours.

Such a script can also repeat the very same thing a hundred times. People can't. By the third attempt they type something slightly different.

## Stop 4: repair it and make it stick

The repair itself is often short. A number was meant as seconds and read as milliseconds, that sort of thing. What takes longer is finding out whether the change knocks something over elsewhere.

That is why a good repair comes with a test, a small program that checks exactly the broken spot. Before the repair it has to fail, and afterwards it has to pass. From then on it runs along with every change, so the same bug can't sneak back in through the kitchen door.

![The skull in the workshop](scene:workshop)

## Stop 5: the checks

Next, a computer takes a look. The website and the bot are examined separately, since they are written in different languages.

**Website and Control Panel:** Is the code tidy? Do the types match? Do the tests pass? Can the whole thing be built into a finished site?

**Bot:** Do all the files compile, and do the tests pass?

When both sides are green, they are turned into two containers. A container is a package that holds a program together with everything it needs to run. The bot gets one more check, which looks for the file with the plans in its package. Without that file it would take every server for a Free one.

Other checks run alongside and have nothing to do with your bug. One looks for passwords saved by accident. Two more compare the building blocks we use from other people with lists of known weak spots. They also run early every Monday, because a weak spot can become known without a single letter changing on our side.

## Stop 6: a version gets its name

Repaired doesn't mean released. For that, one particular state of the code is given a label with a number, such as `v2.4.0`. Each of the three numbers has a meaning:

- The last one goes up for repairs.
- The middle one goes up when something new is added.
- The first one goes up when something old no longer works the way it did.

The label sets off the next round. It begins by checking that this state of the code belongs to the main branch, so nothing half finished can slip in from the side. All the checks from stop 5 run once more, and only then are the packages built.

## Stop 7: the seal

How can you tell that a package really comes from us, and that nobody has tinkered with it on the way? People used to press wax onto a letter. These days it is done with maths.

For each file a checksum is calculated, which is a kind of fingerprint. Change one character and it looks completely different. The fingerprints are then signed with a secret key. The matching public key is part of the project. With it, anyone who has the files can check the signature, but nobody can forge one.

A note about the origin goes with it. It records which state of the code the package was made from, and in which run.

If the secret key is missing, everything stops. There is no version without a seal, not even as an exception on a Friday night.

> **Skull:** Nobody vouches for me being genuine. You have to knock.

## Stop 8: switching over

The new version doesn't move onto the server by itself. A person starts this step by hand.

First, the old packages are put aside. Then the new ones start, and the process waits until the bot and the website both report that they are well. If that hasn't happened within seven minutes, the old ones go back in. One more day with a bug you know beats a night with one you don't.

You may be listening to music at that very moment. Before it goes, the bot makes a note of the song, the second and the queue. If it is back within 15 minutes and somebody is still in the channel, it carries on from there. This command tells you whether it has only just got up:

```command
/uptime
```

![The player after the return](shot:player)

## Stop 9: one line in the changelog

What remains is a sentence: "`/timeshift` jumps to the given position instead of the beginning." Nobody can see the road behind it, which is how it should be. All versions are listed on the [changelog](/changelog) page.

There is no general answer to how long this takes. The checks are a matter of minutes. Repeating the bug can swallow an evening if the report only says "doesn't work".

So if you have just come across something, write down the last three things you did while you still remember them. Add the time as well. It leaves the bug very few places to hide at stop 3.
