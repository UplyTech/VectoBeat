import test from "node:test"
import assert from "node:assert/strict"
import { todoToday } from "@/components/admin/overview"

test("only what waits is listed, the most pressing first", () => {
  const list = todoToday({ tickets: 2, messages: 0, appeals: 1, payments: 0 })
  assert.deepEqual(list.map((entry) => [entry.tab, entry.count]), [["ticket", 2], ["appeals", 1]])
  assert.deepEqual(todoToday({ tickets: 0, messages: 0, appeals: 0, payments: 0 }), [])
})

test("one and many read right in both languages", () => {
  const [one] = todoToday({ tickets: 1, messages: 0, appeals: 0, payments: 0 })
  assert.deepEqual([one.words.en, one.words.de], ["1 ticket waits for an answer", "1 Ticket wartet auf Antwort"])
  const [many] = todoToday({ tickets: 0, messages: 3, appeals: 0, payments: 0 })
  assert.deepEqual([many.words.en, many.words.de], ["3 messages from the website wait for an answer", "3 Nachrichten von der Website warten auf Antwort"])
})
