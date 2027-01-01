/** Kinds of mails. */
import type { listMails } from "@/lib/team/mailbox"

export type List = Awaited<ReturnType<typeof listMails>> & { missing: string[] }

export const NAMES = {
  SUPPORT_IMAP_HOST: { en: "Address of the mail server for reading", de: "Adresse des Mailservers zum Lesen" },
  SUPPORT_IMAP_USER: { en: "User name of the support mailbox, usually the mail address", de: "Benutzername des Support-Postfachs, meist die Mail-Adresse" },
  SUPPORT_IMAP_PASSWORD: { en: "Password of the mailbox", de: "Passwort des Postfachs" },
}
