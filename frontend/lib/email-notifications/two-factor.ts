/** Mails about two-factor sign-in. */
import { sendNotificationEmail } from "@/lib/mailer"
import { renderMarkdownEmail } from "@/lib/email-templates"
import type { Words } from "@/lib/i18n/translate"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { speaker, normalizedAppUrl, SECURITY_BUTTON } from "./common"

const TWO_FACTOR_TEXTS: Record<"backoff" | "hard-lock" | "staff-unlock", Words<{ subject: string; body: string; advice: string }>> = {
  backoff: {
    en: {
      subject: "Several wrong 2FA codes for your account",
      body: "Someone entered several wrong two-factor codes for your VectoBeat account. After each further wrong code, new sign-ins are now paused for a while.",
      advice: "Was that not you? Then someone else has your Discord login. Change your Discord password and end unknown sessions in your account under “Security”.",
    },
    de: {
      subject: "Mehrere falsche 2FA-Codes für dein Konto",
      body: "Jemand hat für dein VectoBeat-Konto mehrere falsche Zwei-Faktor-Codes eingegeben. Nach jedem weiteren falschen Code sind neue Anmeldungen jetzt eine Zeit lang gesperrt.",
      advice: "Warst du das nicht? Dann kennt jemand deine Zugangsdaten für Discord. Ändere dein Discord-Passwort und beende unbekannte Sitzungen in deinem Konto unter „Sicherheit“.",
    },
  },
  "hard-lock": {
    en: {
      subject: "Signing in with a 2FA code is blocked",
      body: "There were 100 wrong two-factor codes in a row, so nobody can sign in to your VectoBeat account with a code right now. To unlock it, enter a valid code on a device that is still signed in, or write to our support.",
      advice: "Was that not you? Then someone else has your Discord login. Change your Discord password and end unknown sessions in your account under “Security”.",
    },
    de: {
      subject: "Anmeldung mit 2FA-Code ist gesperrt",
      body: "Es gab 100 falsche Zwei-Faktor-Codes in Folge. Deshalb kann sich gerade niemand mit einem Code in deinem VectoBeat-Konto anmelden. Zum Entsperren gibst du auf einem Gerät, das noch angemeldet ist, einen gültigen Code ein, oder du schreibst unserem Support.",
      advice: "Warst du das nicht? Dann kennt jemand deine Zugangsdaten für Discord. Ändere dein Discord-Passwort und beende unbekannte Sitzungen in deinem Konto unter „Sicherheit“.",
    },
  },
  "staff-unlock": {
    en: {
      subject: "Our support unlocked your 2FA sign-in",
      body: "Our support team lifted the two-factor lock of your VectoBeat account. You can sign in with a code again.",
      advice: "You did not ask for this? Then write to our support right away and change your Discord password.",
    },
    de: {
      subject: "Unser Support hat deine 2FA-Anmeldung entsperrt",
      body: "Unser Support hat die Zwei-Faktor-Sperre deines VectoBeat-Kontos aufgehoben. Du kannst dich wieder mit einem Code anmelden.",
      advice: "Du hast nicht darum gebeten? Dann schreib sofort unserem Support und ändere dein Discord-Passwort.",
    },
  },
}

/**
 * Two-factor alerts to the account owner (R7-1, R7-4): the backoff lock
 * started, the hard lock was reached, or staff lifted the locks.
 */
export const sendTwoFactorAlertEmail = async ({
  to,
  kind,
  language,
}: {
  to: string
  kind: "backoff" | "hard-lock" | "staff-unlock"
  language: UiLanguage
}) => {
  const say = speaker(language)
  const texts = say(TWO_FACTOR_TEXTS[kind])
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: texts.subject,
    preview: texts.body,
    html: renderMarkdownEmail({
      language,
      title: texts.subject,
      markdown: `${texts.body}\n\n${texts.advice}`,
      button:
        kind === "staff-unlock"
          ? { label: say({ en: "Write to support", de: "Support schreiben" }), url: `${normalizedAppUrl}/support-desk` }
          : { label: say(SECURITY_BUTTON), url: `${normalizedAppUrl}/account` },
    }),
  })
}
