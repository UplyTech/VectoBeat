import test from "node:test"
import assert from "node:assert/strict"
import { mailboxSetup, syncMailbox } from "@/lib/team/mailbox"
import { TeamError } from "@/lib/team/errors"
import { world, inbox } from "./support/team-mailbox"

test("without setup the page learns which variables are missing, never a value", async () => {
  assert.deepEqual(mailboxSetup({ SUPPORT_IMAP_USER: "me" }), { ready: false, missing: ["SUPPORT_IMAP_HOST", "SUPPORT_IMAP_PASSWORD"] })
  assert.deepEqual(mailboxSetup({ SUPPORT_IMAP_USER: "me", SUPPORT_IMAP_HOST: "h", SUPPORT_IMAP_PASSWORD: "p" }), { ready: true, host: "h", port: 993, secure: true, user: "me", password: "p" })
  const { db } = world()
  await assert.rejects(syncMailbox({ db, force: true }), (error: TeamError) => error.status === 409 && error.code === "not_set_up" && !JSON.stringify(error.details).includes("p@"))
})

test("a mailbox that does not answer is an answer of its own", async () => {
  const { db } = world()
  const open = async () => ({ ...(await inbox({})()), connect: async () => Promise.reject(new Error("AUTH user pass")) })
  await assert.rejects(syncMailbox({ db, force: true, open }), (error: TeamError) => error.status === 502 && error.message === "mailbox_away")
})
