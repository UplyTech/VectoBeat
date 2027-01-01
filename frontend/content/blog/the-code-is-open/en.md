# The source code is open
Everybody can read the code of VectoBeat. A walk through its folders, the licence and the checks before a change.

Source code is the recipe of a program. With most bots you are handed the cake and have to trust whoever baked it. Our recipe lies open on the table. What that means, and what the project looks like from the inside, fits into a short walk. You don't need to be a programmer to come along.

## What the licence allows

It is called the Elastic License 2.0. You may read the code, change it and pass it on without asking. On your own computer and in your own network you need nothing else either: the bot plays on one server there.

In public it is different. If other people are supposed to use your copy, you need a key from us.

- You get it [on request](/licence), and it only fits your bot.
- If you earn money with it, 25 percent of that revenue goes to us. If you earn nothing, you pay nothing.
- The name, the logo and the skull aren't included. Your copy needs a name of its own.

Strictly speaking this is not open source, which is why we don't call it that. Until early 2027 the code was under the Apache License 2.0, and for the versions from back then it still is.

## Two halves, one project

At the top level, two big parts sit next to each other.

| Folder | What's inside | Language |
| --- | --- | --- |
| `bot` | Everything that answers in Discord and starts music | Python |
| `frontend` | The website and the Control Panel | TypeScript |
| `docs` | Explanations for people who work on the code | English |
| `scripts` | Small helpers, for example for the list of commands | Mixed |

Between them lies a plain little file, `plan-capabilities.json`. It says what each plan can do, such as the 100 songs in the queue on Free. Both halves read the same file. Written down in two places, the number would sooner or later become two numbers, and the Control Panel would promise something the bot doesn't keep.

## A command from the inside

Open the folder `bot/src/commands` and choose one. The files are sorted by topic, such as queue, quiz, favourites or connection. Every command has a name, a sentence that describes it and the steps it carries out.

You have met that sentence before. Discord shows it as soon as you type a slash:

```command
/shuffle
```

A script turns the same sentences into the list of commands in our documentation, and `/help` gets its list from the running bot. So when a command is added, it turns up everywhere without anybody having to remember.

![The list of commands](shot:commands)

The actual work often happens one floor below, in the folder `services`. That is where you find out how a song gets blocked, or what happens at the end of an evening. It pays off when you press a button in the browser instead of typing a command, because both arrive at the same rules.

## Starting it at home

For reading along, a text editor is enough. Running the bot yourself takes more patience than skill.

1. Create an application with a bot of its own in Discord. It gets a secret key that nobody but you should ever see.
2. Install Python 3.14 for the bot and Node 26 for the website.
3. Find the three flatmates: MySQL as the database, Redis as the short-term memory and Lavalink for the sound.
4. Copy the file `.env.example` to `.env` and fill it in. A script tells you what is still missing.

That one `.env` serves both halves. It is full of secrets, so it must never be part of a change you send to somebody.

![The skull in the workshop](scene:workshop)

## From your idea to a change

It begins with a conversation. Before you spend three evenings building, write down what bothers you and how it should be afterwards. Somebody may already be on it, or there may be a reason you can't tell from the code.

After that, keep it small. A change that repairs one bug can be read in ten minutes. One that also tidies up and swaps some colours will lie around, because nobody dares to touch it.

The first word says what kind of change it is. `fix:` is a repair, `feat:` is something new and `docs:` is text. Then you describe what used to happen and what happens now. If people can see the difference, add a picture.

Our form asks about the risk as well. What is the worst that could break, and how do we get back? It is an uncomfortable question, and it is a good way to find mistakes.

## What is checked before a change

Run the checks on your own computer before you send anything. Ours will do the same ones later.

| Check | What it finds |
| --- | --- |
| Lint | Untidy or suspicious code |
| Types | A number where text belongs |
| Tests | Something that still worked yesterday |
| Build | A website that can't be put together |
| Compile | Python files with broken grammar |

For playback there is also a script that runs through a short scene with the queue, using a stand-in for Lavalink. You won't hear any music from it.

Then a person reads the change. If it comes from a copy of the project, nothing starts on our computer by itself before that. Code from strangers could do damage there before anyone has looked at it. This takes time, and we think it is well spent.

Once a change has been accepted, everything runs again. The finished packages are built too, and a program searches the entire history of the project for passwords that were saved by accident. It has to be the entire history, because a deleted password can still be read in an old version.

> **Skull:** Feel free to look inside my head. There isn't much in it, but it's neatly labelled.

## Helping without programming

Words need helpers as well. On the [translation page](/translate) you suggest better sentences in your own language, without opening a single file. Under [Ideas](/ideas) you vote on what matters next, or add something yourself.

Reports of bugs help too, as long as they are precise. "Doesn't work" is hard to repair. "I added two songs, skipped the first one, and then there was silence" is half the job done.

![The skull with some post](scene:mail)

There is one exception. If you find a security hole, please tell us before you tell the public. You will find the address with the [security updates](/security-patches). That gives us a chance to close the hole before anyone makes use of it.

## A place to begin

Take a command you type every day and look for its file. Read the description and the first twenty lines, no more. Much of it may be a mystery, but you will recognise words from Discord.

Or start with the tests, in the folder `bot/tests`. A good one reads like a very short story: three people are in the channel, two of them vote, the song is skipped. The other programs that play a part are listed under [Technology we use](/technik).
