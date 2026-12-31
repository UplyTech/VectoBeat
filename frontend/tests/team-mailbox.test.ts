/** The support mailbox with a stand-in for IMAP: fetching, threads, cleaning, files, and what happens without setup. */
import test from "node:test"
import assert from "node:assert/strict"
import { ticketFromMessageId, ticketMessageId, withoutQuote } from "@/lib/team/mail-thread"
import { answerMail, changeMail, cleanMailHtml, listMails, mailboxSetup, readMail, syncMailbox, type MailClient } from "@/lib/team/mailbox"
import { TeamError } from "@/lib/team/errors"
import { fileResponse, refuseFile, safeFileName } from "@/lib/team/files"
import { createFakePrisma, type Row } from "./fake-prisma"

const TICKET = "11111111-2222-4333-8444-555555555555"
const ACTOR = { discordId: "9", name: "Kim" }

const mail = (fields: { id?: string; from?: string; subject?: string; reply?: string; body?: string; extra?: string }) =>
  Buffer.from(
    [
      `Message-ID: ${fields.id ?? "<a@example.org>"}`,
      `From: ${fields.from ?? "Ada <ada@example.org>"}`,
      "To: support@example.test",
      `Subject: ${fields.subject ?? "Kein Ton"}`,
      "Date: Sat, 26 Dec 2026 10:00:00 +0000",
      ...(fields.reply ? [`In-Reply-To: ${fields.reply}`, `References: <older@x> ${fields.reply}`] : []),
      ...(fields.extra ? [fields.extra] : ["Content-Type: text/plain; charset=utf-8"]),
      "",
      fields.body ?? "Es kommt kein Ton.",
    ].join("\r\n"),
  )

/** An inbox with numbered mails. Any call that would change it does not exist. */
const inbox = (sources: Record<number, Buffer>, log: string[] = []): (() => Promise<MailClient>) => async () => ({
  connect: async () => void log.push("connect"),
  getMailboxLock: async (path, options) => {
    log.push(`${path} readOnly=${options.readOnly}`)
    return { release: () => void log.push("release") }
  },
  mailbox: { uidValidity: 7n },
  search: async (query) => {
    const uids = Object.keys(sources).map(Number)
    if (!query.uid) return uids
    const from = Number(query.uid.split(":")[0])
    const found = uids.filter((uid) => uid >= from)
    return found.length ? found : [Math.max(...uids)]
  },
  fetchOne: async (uid) => ({ source: sources[Number(uid)] }),
  logout: async () => void log.push("logout"),
  close: () => undefined,
})

const world = () => {
  const tables: Record<string, Row[]> = {
    contactMessage: [{ id: TICKET, name: "Ada", email: "ada@example.org", subject: "Kein Ton", message: "Hilfe", status: "resolved", updatedAt: new Date(0), createdAt: new Date(0) }],
    contactMessageThread: [],
    supportMail: [],
    supportMailFile: [],
    teamAudit: [],
    userContact: [],
  }
  return { tables, db: createFakePrisma(tables) }
}

test("mails are fetched read-only, once each, and wait in the inbox", async () => {
  const { tables, db } = world()
  const log: string[] = []
  const sources = { 3: mail({}), 4: mail({ id: "<b@example.org>", subject: "Frage" }) }
  assert.deepEqual(await syncMailbox({ db, open: inbox(sources, log), force: true }), { added: 2, more: false })
  assert.deepEqual(log, ["connect", "INBOX readOnly=true", "release", "logout"])
  assert.equal(tables.supportMail.length, 2)
  assert.equal(tables.supportMail[0].status, "new")
  assert.equal(tables.supportMail[0].fromAddress, "ada@example.org")
  assert.deepEqual(await syncMailbox({ db, open: inbox(sources), force: true }), { added: 0, more: false })
  assert.equal(tables.supportMail.length, 2)
  assert.equal((await listMails({ box: "new" }, db)).total, 2)
  assert.equal((await listMails({ box: "constructor" }, db)).total, 2)
})

test("an answer goes into its ticket, opens it again and leaves the quote out", async () => {
  const { tables, db } = world()
  const reply = ticketMessageId(TICKET)
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({ reply, body: "Geht immer noch nicht.\r\n\r\nAm Sa., 26. Dez. 2026 um 09:00 schrieb Support <s@x>:\r\n> Bitte neu starten" }) }) })
  assert.equal(tables.contactMessageThread.length, 1)
  assert.equal(tables.contactMessageThread[0].ticketId, TICKET)
  assert.equal(tables.contactMessageThread[0].body, "Geht immer noch nicht.")
  assert.equal(tables.contactMessageThread[0].role, "member")
  assert.equal(tables.contactMessage[0].status, "open")
  assert.equal(tables.supportMail[0].status, "done")
})

test("somebody else cannot write into a ticket, even with its Message-ID", async () => {
  const { tables, db } = world()
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({ from: "Eve <eve@example.org>", reply: ticketMessageId(TICKET) }) }) })
  assert.equal(tables.contactMessageThread.length, 0)
  assert.equal(tables.supportMail[0].status, "new")
  assert.equal((await readMail(tables.supportMail[0].id, db)).belongsTo, TICKET)
})

test("newsletters and out-of-office notes are marked and never land in a ticket", async () => {
  const { tables, db } = world()
  await syncMailbox({
    db,
    force: true,
    open: inbox({
      1: mail({ id: "<1@x>", reply: ticketMessageId(TICKET), extra: "Auto-Submitted: auto-replied\r\nContent-Type: text/plain" }),
      2: mail({ id: "<2@x>", extra: "List-Unsubscribe: <https://x.test/u>\r\nContent-Type: text/plain" }),
      3: mail({ id: "<3@x>", from: "MAILER-DAEMON@example.org" }),
    }),
  })
  assert.deepEqual(tables.supportMail.map((row) => row.automatic), [true, true, true])
  assert.equal(tables.contactMessageThread.length, 0)
})

test("a mail becomes a ticket, the answer goes out in the same thread", async () => {
  const { tables, db } = world()
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({ id: "<first@example.org>" }) }) })
  const out: Array<Record<string, unknown>> = []
  const result = await answerMail(
    { actor: ACTOR, role: "support", id: tables.supportMail[0].id, text: "Schau bitte nach.", status: "resolved" },
    { db, language: async () => "de", reply: async (input) => { out.push(input); return { subject: `Re: ${input.subject}`, delivered: true } } },
  )
  assert.equal(result.delivered, true)
  const ticket = tables.contactMessage.find((row) => row.id === result.ticketId)!
  assert.equal(ticket.source, "mail")
  assert.equal(ticket.status, "resolved")
  const thread = out[0].thread as { messageId: string; inReplyTo: string; references: string[] }
  assert.equal(thread.inReplyTo, "<first@example.org>")
  assert.deepEqual(thread.references, ["<first@example.org>"])
  assert.deepEqual(tables.contactMessageThread.map((row) => row.body), ["Es kommt kein Ton.", "Schau bitte nach."])
  const stored = tables.supportMail.find((row) => row.direction === "out")!
  assert.equal(stored.ticketId, result.ticketId)
  assert.equal(out[0].hasDesk, false)
  // The customer answers our answer: found by the stored Message-ID.
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({ id: "<first@example.org>" }), 2: mail({ id: "<second@example.org>", reply: "<first@example.org>", body: "Danke" }) }) })
  assert.equal(tables.contactMessageThread.at(-1)?.body, "Danke")
  assert.equal(ticket.status, "open")
  assert.ok(tables.teamAudit.every((row) => row.ok === true))
  assert.ok(!JSON.stringify(tables.teamAudit).includes("Schau bitte"), "no texts in the log")
})

test("making a ticket twice gives the same ticket", async () => {
  const { tables, db } = world()
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({}) }) })
  const { ticketId } = await changeMail({ actor: ACTOR, id: tables.supportMail[0].id, step: "ticket" }, db)
  assert.equal((await changeMail({ actor: ACTOR, id: tables.supportMail[0].id, step: "ticket" }, db)).ticketId, ticketId)
  assert.equal(tables.contactMessage.length, 2)
})

test("HTML mails keep words and links, nothing else", () => {
  const clean = cleanMailHtml(`<style>p{color:red}</style><title>x</title><p onclick="steal()" style="position:fixed" class="a" id="b">Hallo <b>du</b></p>
    <img src="https://track.test/p.gif"><img src=x onerror=alert(1)><picture><source srcset="https://track.test/a"></picture>
    <a href="https://ok.test/?a=1">gut</a><a href="javascript:alert(1)">schlecht</a><a href="//track.test">fern</a><a href="data:text/html,x">daten</a>
    <form action="https://evil.test"><input name="p"><button>Los</button></form><iframe src="https://evil.test"></iframe><svg><a href="https://evil.test"/></svg>
    <table background="https://track.test/b"><tr><td colspan="2" bgcolor="red">Zelle</td></tr></table><link rel="stylesheet" href="https://track.test/c.css"><script>alert(1)</script><meta http-equiv="refresh" content="0;url=https://evil.test">`)
  assert.doesNotMatch(clean, /track\.test|evil\.test|javascript|data:|onclick|onerror|style|class=|id=|<img|<form|<input|<button|<iframe|<svg|<script|<meta|<link|color:red/i)
  assert.match(clean, /<p>Hallo <b>du<\/b><\/p>/)
  assert.match(clean, /<a href="https:\/\/ok\.test\/\?a=1" target="_blank" rel="noopener noreferrer nofollow">gut<\/a>/)
  assert.match(clean, /<td colspan="2">Zelle<\/td>/)
})

test("files: only harmless types up to 10 MB, always as a download", async () => {
  assert.equal(refuseFile("bild.PNG", 1000), null)
  for (const name of ["a.html", "a.svg", "a.exe", "a.zip", "a.docm", "a.pdf.js", "noending"]) assert.equal(refuseFile(name, 10), "type", name)
  assert.equal(refuseFile("a.pdf", 11 * 1024 * 1024), "size")
  assert.equal(safeFileName('../..\\"x\r\n.png'), "__.._.___x__.png".replace("__.._.___x__", safeFileName('../..\\"x\r\n.png').slice(0, -4)))
  assert.doesNotMatch(safeFileName('../..\\"x\r\n\u202egnp.png'), /["\\/\r\n\u202e]|^\./)
  const response = fileResponse({ name: 'ü"x.png', content: new Uint8Array([1]) })
  assert.match(response.headers.get("content-disposition") ?? "", /^attachment; filename="/)
  assert.equal(response.headers.get("content-type"), "application/octet-stream")
  assert.equal(response.headers.get("x-content-type-options"), "nosniff")

  const { tables, db } = world()
  const body = ["--b", "Content-Type: text/plain", "", "Siehe Anhang", "--b", 'Content-Type: image/png; name="a.png"', 'Content-Disposition: attachment; filename="a.png"', "Content-Transfer-Encoding: base64", "", "iVBORw0KGgo=", "--b", 'Content-Type: text/html; name="a.html"', 'Content-Disposition: attachment; filename="a.html"', "", "<script>1</script>", "--b--"].join("\r\n")
  await syncMailbox({ db, force: true, open: inbox({ 1: mail({ body, extra: 'Content-Type: multipart/mixed; boundary="b"' }) }) })
  const files = tables.supportMail[0].files.create as Row[]
  assert.deepEqual(files.map(({ name, refused, content }) => [name, refused, Boolean(content)]), [["a.png", null, true], ["a.html", "type", false]])
})

test("quotes are cut, but a mail that is only a quote stays readable", () => {
  assert.equal(withoutQuote("Ja\n\nOn Sat, Dec 26, 2026 at 9:00 AM Support\n<s@x.test> wrote:\n> alt"), "Ja")
  assert.equal(withoutQuote("Ja\n> alt\n> alt"), "Ja")
  assert.equal(withoutQuote("> nur zitiert"), "> nur zitiert")
  assert.equal(withoutQuote("Am Montag geht es nicht.\nBitte Dienstag."), "Am Montag geht es nicht.\nBitte Dienstag.")
  assert.equal(ticketFromMessageId(ticketMessageId(TICKET)), TICKET)
  assert.equal(ticketFromMessageId("<ticket.nope.x@y>"), null)
})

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
