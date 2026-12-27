import assert from "node:assert/strict"
import test from "node:test"
import { commandPicker, groupCommands, readCommands, searchCommands, writeCommand, type BotCommand } from "../lib/bot-commands"
import { createCommandSource } from "../lib/commands"

const entry = (over: Record<string, unknown> = {}) => ({
  name: "/loop",
  description: "Repeat the current song or the whole queue.",
  category: "Music",
  usage: "/loop <mode>",
  example: "queue",
  words: "repeat wiederholen",
  topic: "While it plays",
  needs: [],
  serverOnly: false,
  chatNames: ["loop"],
  parameters: [{ name: "mode", description: "What to repeat", required: true, type: "string", choices: ["Off", "Song"], min: null, max: null }],
  translations: { de: { Music: "Musik", "Repeat the current song or the whole queue.": "Wiederholt das Lied.", Off: "Aus" }, fr: { Music: "Musique" } },
  ...over,
})

test("the list of the bot is taken over as it is, in its order and with its translations", () => {
  const commands = readCommands([entry({ name: "/zebra", category: "New things" }), entry()])
  assert.deepEqual(commands.map((command) => command.name), ["zebra", "loop"])
  assert.deepEqual(commands[1].description, { en: "Repeat the current song or the whole queue.", de: "Wiederholt das Lied." })
  assert.equal(commands[1].parameters[0].choices[0].de, "Aus")
  assert.equal(commands[0].category.en, "New things")
  assert.deepEqual(groupCommands(commands).map((group) => group.category.en), ["New things", "Music"])
})

test("a broken or older feed does not break the page", () => {
  assert.deepEqual(readCommands(null), [])
  assert.deepEqual(readCommands([null, 5, {}, { name: "" }]), [])
  const [old] = readCommands([{ name: "/play", description: "Play", category: "Music" }])
  assert.deepEqual([old.parameters, old.needs, old.example], [[], [], ""])
})

test("search understands name, meaning and what can follow, in the reader's language", () => {
  const commands = readCommands([entry(), entry({ name: "/skip", words: "next weiter", description: "Skip.", usage: "/skip", parameters: [], translations: {} })])
  const names = (wish: string) => searchCommands(commands, wish, "de").map((command) => command.name)
  assert.deepEqual(names("wiederholen"), ["loop"])
  assert.deepEqual(names("/sk"), ["skip"])
  assert.deepEqual(names("aus"), ["loop"])
  assert.equal(names("").length, 2)
})

test("the panel builds the line from the parameters of the command", () => {
  const [loop] = readCommands([entry()])
  assert.equal(writeCommand(loop, { mode: "Song" }), "/loop mode:Song")
  assert.equal(writeCommand(loop, { mode: "  " }), "/loop")
  assert.deepEqual(commandPicker([loop]).map((topic) => topic.name.en), ["While it plays"])
  const play: BotCommand = readCommands([entry({ name: "/play", parameters: [{ name: "query", description: "", required: true, type: "string", choices: [], min: null, max: null }] })])[0]
  assert.equal(writeCommand(play, { query: "Rooftop Static" }), "/play query:Rooftop Static")
})

test("the live bot comes first, its list is kept for the time it is away", async () => {
  let feed: { commands: unknown; commandsVersion: string } | null = { commands: [entry()], commandsVersion: "a" }
  let kept: unknown[] = [entry({ name: "/old" })]
  let saves = 0
  const load = createCommandSource({ status: async () => feed, stored: async () => kept, save: async (next) => (saves++, (kept = next), true) })
  assert.deepEqual((await load()).map((command) => command.name), ["loop"])
  await load()
  assert.equal(saves, 1)
  feed = { commands: [entry(), entry({ name: "/new" })], commandsVersion: "b" }
  await load()
  assert.equal(saves, 2)
  feed = null
  assert.deepEqual((await load()).map((command) => command.name), ["loop", "new"])
})
