/** Commands inside texts carry the name Discord shows in the language of the reader. Addresses stay. */
import test from "node:test"
import assert from "node:assert/strict"
import { englishLine, saidCommands } from "@/lib/command-names"
import { pick } from "@/lib/i18n/translate"

test("commands in a sentence are translated, addresses are not", () => {
  const said = (text: string) => saidCommands(text, "de")
  assert.equal(said("Tippe /play und Enter."), "Tippe /spielen und Enter.")
  assert.equal(said("Mit `/playlist save` und (/skip)"), "Mit `/playlist speichern` und (/überspringen)")
  assert.equal(said("/play query:lofi beats"), "/spielen lied:lofi beats")
  for (const text of ["[Datenschutz](/privacy)", '<a href="/profile">', "https://vectobeat.test/play", "Seite /guide/no-sound", "Seite /queue/7", "und/oder"]) assert.equal(said(text), text)
  assert.equal(saidCommands("Type /play", "en"), "Type /play")
})

test("every text on a page goes through it, and both names are understood", () => {
  assert.deepEqual(pick({ en: ["Type /play"], de: ["Schreib /play"] }, "de"), ["Schreib /spielen"])
  assert.equal(pick({ en: "Type /play", de: "Schreib /play" }, "en"), "Type /play")
  assert.equal(englishLine("/spielen lofi", "de"), "/play lofi")
  assert.equal(englishLine("/play lofi", "de"), "/play lofi")
})
