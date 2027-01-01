/** Fetches new mails. */
import { logError } from "@/lib/utils/error-handling"
import { TeamError } from "./errors"
import { teamDb, type Db } from "./tickets"
import { mailboxSetup, MAIL_LIMITS } from "./mailbox-setup"
import { storeMail } from "./mailbox-store"

/** What this file needs of an ImapFlow client. */
export type MailClient = {
  connect: () => Promise<void>
  getMailboxLock: (_path: string, _options: { readOnly: boolean }) => Promise<{ release: () => void }>
  mailbox: { uidValidity: bigint } | boolean
  search: (_query: { uid?: string; since?: Date }, _options: { uid: true }) => Promise<number[] | false | undefined>
  fetchOne: (_uid: string, _query: { source: { maxLength: number } }, _options: { uid: true }) => Promise<{ source?: Buffer } | false>
  logout: () => Promise<void>
  close: () => void
}

export const connectTo = async (setup: Extract<ReturnType<typeof mailboxSetup>, { ready: true }>): Promise<MailClient> => {
  const { ImapFlow } = await import("imapflow")
  const client = new ImapFlow({
    host: setup.host,
    port: setup.port,
    secure: setup.secure,
    // Port 143: never send the password without encryption.
    ...(setup.secure ? {} : { doSTARTTLS: true }),
    auth: { user: setup.user, pass: setup.password },
    logger: false,
    disableAutoIdle: true,
    socketTimeout: 30_000,
  })
  // Without a listener a lost connection would end the whole server.
  client.on("error", () => undefined)
  return client as unknown as MailClient
}

type SyncResult = { added: number; more: boolean }
let running: Promise<SyncResult> | null = null
let lastSync = 0

const fetchNew = async (db: Db, open: () => Promise<MailClient>): Promise<SyncResult> => {
  const { simpleParser } = await import("mailparser")
  const client = await open()
  try {
    await client.connect()
    const lock = await client.getMailboxLock("INBOX", { readOnly: true })
    try {
      const uidValidity = typeof client.mailbox === "object" ? String(client.mailbox.uidValidity) : "0"
      const last: Db | null = await db.supportMail.findFirst({ where: { uidValidity }, orderBy: { uid: "desc" } })
      const since = new Date(Date.now() - MAIL_LIMITS.firstDays * 86_400_000)
      const found = (await client.search(last?.uid ? { uid: `${last.uid + 1}:*` } : { since }, { uid: true })) || []
      // "5:*" always includes the newest mail, even if its number is 4.
      const fresh = found.filter((uid) => uid > (last?.uid ?? 0)).sort((a, b) => a - b)
      let added = 0
      for (const uid of fresh.slice(0, MAIL_LIMITS.perRun)) {
        const message = await client.fetchOne(String(uid), { source: { maxLength: MAIL_LIMITS.mailBytes } }, { uid: true })
        if (!message || !message.source) continue
        const parsed = await simpleParser(message.source, { keepCidLinks: true, skipTextToHtml: true, skipImageLinks: true, maxHtmlLengthToParse: 1_000_000 })
        if ((await storeMail(parsed, { uid, uidValidity }, db)) !== "known") added++
      }
      return { added, more: fresh.length > MAIL_LIMITS.perRun }
    } finally {
      lock.release()
    }
  } finally {
    await client.logout().catch(() => client.close())
  }
}

/** Fetches new mails, at most once a minute and never twice at the same time. */
export const syncMailbox = async ({ db = teamDb(), open, force = false }: { db?: Db; open?: () => Promise<MailClient>; force?: boolean } = {}): Promise<SyncResult> => {
  const setup = mailboxSetup()
  if (!setup.ready && !open) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  if (running) return running
  if (!force && Date.now() - lastSync < 60_000) return { added: 0, more: false }
  running = fetchNew(db, open ?? (() => connectTo(setup as Extract<typeof setup, { ready: true }>)))
  try {
    const result = await running
    lastSync = Date.now()
    return result
  } catch (error) {
    logError("[VectoBeat] Support mailbox could not be read:", error)
    throw new TeamError(502, "mailbox_away")
  } finally {
    running = null
  }
}

/** Every five minutes, so that answers reach their ticket without anybody looking. */
export const startMailboxSync = () => {
  if (!mailboxSetup().ready) return
  const tick = () => void syncMailbox().catch(() => undefined)
  tick()
  setInterval(tick, 5 * 60_000).unref?.()
}
