import assert from "node:assert/strict"
import test from "node:test"
import { createFakePrisma, type Row } from "./fake-prisma"
import { addComment, deleteComment, listComments } from "../lib/community/comments"
import { CommunityError } from "../lib/community/core"
import { openCases, report, settle } from "../lib/community/moderation"

const world = () => {
  const all: Record<string, Row[]> = { blogPost: [{ id: "p1", slug: "neu" }], filterWord: [{ word: "blödmann" }] }
  return { all, db: createFakePrisma(all, { blogComment: { createdAt: new Date() }, communityReport: { status: "open", createdAt: new Date() } }) }
}

test("a comment carries the name of the account, a listed word waits for a look", async () => {
  const { all, db } = world()
  const { comment } = await addComment("neu", { id: "1000000001", name: "Mila" }, "Danke, das hat geholfen.", db)
  assert.deepEqual([comment?.author, comment?.mine], ["Mila", true])
  assert.deepEqual(await addComment("neu", { id: "1000000002", name: "Kai" }, "Du Blödmann", db), { comment: null, held: true })
  assert.equal((await listComments("neu", "1000000002", db)).length, 1)
  await assert.rejects(addComment("weg", { id: "1000000001", name: "Mila" }, "Hallo", db), (error: unknown) => error instanceof CommunityError && error.code === "text_missing")
  assert.equal(all.blogComment.length, 2)
})

test("only the writer deletes a comment, and the team sees held and reported ones", async () => {
  const { all, db } = world()
  const { comment } = await addComment("neu", { id: "1000000001", name: "Mila" }, "Hallo", db)
  await assert.rejects(deleteComment(comment!.id, "1000000009", db))
  await report("1000000009", { kind: "comment", id: comment!.id, reason: "advertising" }, db)
  const [found] = await openCases(db)
  assert.deepEqual([found.kind, found.author, found.path, found.text], ["comment", "Mila", "/blog/neu", "Hallo"])
  await deleteComment(comment!.id, "1000000001", db)
  assert.equal(all.blogComment.length, 0)
  assert.equal(typeof settle, "function")
})
