# Who gets to skip around here?
Three ways to settle it, each set up in two minutes: everybody, a vote, or only the DJs.

A freshly invited VectoBeat treats everyone the same. Anybody in the channel can skip, stop and empty the queue. With five friends that is lovely. With fifty people you end up hearing nothing but intros.

| Who is there? | What fits | How |
| --- | --- | --- |
| The same few friends every time | Everyone may do everything | Change nothing |
| An open channel, people come and go | A vote | Use `/voteskip` |
| A big evening with a plan | DJs only | Pick a DJ role |

## The vote

It needs no setup. One person types `/voteskip`, the others press the button below. Once more than half of the listeners agree, the next song plays. Bots are not counted, and anyone who leaves the channel takes their vote along.

As long as everybody can still use `/skip`, this is good manners rather than a rule. To make it one, open "Rights and DJs" in the Control Panel and set "Skip songs" to a vote. From then on `/skip` is just one vote like any other.

![Rights and DJ roles in the Control Panel](shot:dj)

## The DJ role

Pick a role your server already has, or create a new one in Discord. Then type this and choose it:

```command
/dj add-role
```

Now only that role can skip, stop, sort and change the volume. Adding songs stays open to everyone. You need no role yourself, because people who manage the server are always allowed.

`/dj show` lists who pressed what most recently, which ends most arguments before they start. Too strict after all? `/dj clear` removes every DJ role again.

There is a longer version in the [guide to the DJ role](/guide/dj-role).
