import { PEOPLE, TINTS } from "@/lib/tints"
import test from "node:test"
import assert from "node:assert/strict"
import { contrast, readableAccent } from "@/components/panel/accent"
import { parseCommand } from "@/components/panel/command-line"
import { groupEvenings } from "@/components/panel/evenings"
import { arrangeMenu, moveInMenu, parseMenu, toggleIn, type MenuPrefs } from "@/components/panel/menu-order"

const groups = [
  { label: "Music", items: ["start", "player", "history"].map((id) => ({ id })) },
  { label: "People", items: ["stats", "team"].map((id) => ({ id })) },
]
const none: MenuPrefs = { pinned: [], hidden: [], order: [] }
const ids = (list: Array<{ items: Array<{ id: string }> }>) => list.map((group) => group.items.map((item) => item.id).join(" "))

test("without a choice the menu stays as it is", () => {
  const menu = arrangeMenu(groups, none, "start")
  assert.deepEqual([menu.pinned.length, ids(menu.groups)], [0, ["start player history", "stats team"]])
})

test("pinned items move to the top, hidden ones go, empty groups go too", () => {
  const menu = arrangeMenu(groups, { pinned: ["team", "player"], hidden: ["stats"], order: [] }, "start")
  assert.deepEqual(menu.pinned.map((item) => item.id), ["team", "player"])
  assert.deepEqual(ids(menu.groups), ["start history"])
})

test("the page that is open stays in the menu even if it is hidden", () => {
  assert.deepEqual(ids(arrangeMenu(groups, { ...none, hidden: ["history"] }, "history").groups)[0], "start player history")
})

test("items move within their group, new pages land at its end", () => {
  const order = moveInMenu(groups[0].items.map((item) => item.id), "history", 0)
  assert.deepEqual(order, ["history", "start", "player"])
  const later = [{ label: "Music", items: [...groups[0].items, { id: "new" }] }]
  assert.deepEqual(ids(arrangeMenu(later, { ...none, order }, "start").groups), ["history start player new"])
})

test("a broken or foreign entry in the browser is ignored", () => {
  assert.deepEqual(parseMenu("{"), none)
  assert.deepEqual(parseMenu('{"pinned":["a",3,"a"],"hidden":"x"}'), { pinned: ["a"], hidden: [], order: [] })
  assert.deepEqual(toggleIn(["a", "b"], "a"), ["b"])
  assert.deepEqual(toggleIn(["a"], "b"), ["a", "b"])
})

test("a dark accent is lightened until it can be read, a bright one stays", () => {
  assert.equal(readableAccent("#5ec8b8")?.accent, "#5ec8b8")
  for (const colour of ["#000080", "#101010", "#ff0000", "#6d3bd1", "#ffffff"]) {
    const result = readableAccent(colour)
    assert.ok(result && contrast(result.accent, "#1d1824") >= 4.5, colour)
    assert.ok(contrast(result.accent, result.ink) >= 4.5, colour)
  }
  assert.equal(readableAccent("red; background: url(x)"), null)
})

test("black letters can be read on every drawn colour", () => {
  for (const colour of [...TINTS, ...Object.values(PEOPLE)]) assert.ok(contrast(colour, "#000000") >= 4.5, colour)
})

test("songs after midnight belong to the evening before", () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
  const song = (title: string, playedAt: string, requesterName?: string) => ({ title, author: "", duration: 180_000, playedAt, requesterName })
  const evenings = groupEvenings([song("D", at(13, 1, 30), "Mila"), song("C", at(12, 22), "Mila"), song("B", at(12, 20), "Jonas"), song("A", at(10, 21))], 5)
  assert.equal(evenings.length, 2)
  assert.deepEqual([evenings[0].songs, evenings[0].first.title, evenings[0].last.title, evenings[0].from, evenings[0].to], [3, "B", "D", 20, 25.55])
  assert.equal(evenings[0].day.getDate(), 12)
  assert.equal(evenings[0].most, "Mila")
  // Half of the songs without a name: nobody is called the most active one.
  assert.equal(groupEvenings([song("B", at(12, 22), "Mila"), song("A", at(12, 20))], 5)[0].most, null)
  assert.deepEqual(groupEvenings([], 5), [])
})

test("commands typed in the panel do what they do in Discord", () => {
  assert.deepEqual(parseCommand("/play lofi beats"), { action: "play", data: { query: "lofi beats" } })
  assert.deepEqual(parseCommand("/play query:lofi"), { action: "play", data: { query: "lofi" } })
  assert.deepEqual(parseCommand("/volume 250"), { action: "volume", data: { value: 200 } })
  assert.deepEqual(parseCommand("/loop queue"), { action: "loop", data: { mode: "queue" } })
  assert.deepEqual(parseCommand("/skip"), { action: "skip" })
  assert.deepEqual(parseCommand("/queue"), { view: "player" })
  for (const line of ["/play", "/volume loud", "/loop sometimes", "/dance", "skip", ""]) assert.equal(parseCommand(line), null, line)
})
