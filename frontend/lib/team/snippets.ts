import type { Words } from "@/lib/i18n/translate"

/** Ready-made answers. `{name}` becomes the customer, `{me}` the person who answers. */
export const SNIPPETS: Array<{ id: string; title: Words; body: Required<Pick<Words, "en" | "de">> }> = [
  {
    id: "no-sound",
    title: { en: "No sound", de: "Kein Ton" },
    body: {
      en: "Hi {name},\n\nplease check two things: Is the bot in the same voice channel as you, and is it not muted there? If both are right, type /disconnect, then /connect, and start the song again.\n\nIf it stays silent, send us the name of your server, the channel and the time. Then we look it up.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\nbitte schau zwei Dinge nach: Ist der Bot im selben Sprachkanal wie du, und ist er dort nicht stummgeschaltet? Wenn beides passt, tippe /disconnect, dann /connect, und starte das Lied noch einmal.\n\nBleibt es still, schick uns den Namen deines Servers, den Kanal und die Uhrzeit. Dann sehen wir nach.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "more-details",
    title: { en: "We need more details", de: "Wir brauchen mehr Angaben" },
    body: {
      en: "Hi {name},\n\nthanks for your message. So that we can find it, please tell us:\n- the name of your Discord server\n- which command you used\n- roughly when it happened\n\nA picture of the message helps too.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\ndanke für deine Nachricht. Damit wir es finden, sag uns bitte:\n- den Namen deines Discord-Servers\n- welchen Befehl du benutzt hast\n- wann es ungefähr passiert ist\n\nEin Bild der Meldung hilft auch.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "known-fault",
    title: { en: "We know about it", de: "Wir wissen davon" },
    body: {
      en: "Hi {name},\n\nyou are right, that is a fault on our side. We are working on it and write to you here as soon as it is fixed.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\ndu hast recht, das ist ein Fehler bei uns. Wir arbeiten daran und schreiben dir hier, sobald er behoben ist.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "fixed",
    title: { en: "It is fixed", de: "Es ist behoben" },
    body: {
      en: "Hi {name},\n\nthe fault is fixed. Please try it once more. If something is still wrong, just answer here.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\nder Fehler ist behoben. Probier es bitte noch einmal. Wenn etwas nicht stimmt, antworte einfach hier.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "two-factor",
    title: { en: "Locked out by 2FA", de: "Durch 2FA ausgesperrt" },
    body: {
      en: "Hi {name},\n\nwe can lift the lock once we know that the account is yours. Please write to us from the mail address of your Discord account and tell us your Discord name. Never send us a password or a code.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\nwir können die Sperre aufheben, sobald wir wissen, dass das Konto dir gehört. Schreib uns bitte von der Mail-Adresse deines Discord-Kontos und nenne deinen Discord-Namen. Schick uns nie ein Passwort oder einen Code.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "cancel",
    title: { en: "Cancelling a plan", de: "Plan kündigen" },
    body: {
      en: "Hi {name},\n\nyou can cancel at any time with “Cancel contracts here” at the bottom of every page. The plan then runs until the end of the period you have paid for.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\nkündigen kannst du jederzeit über „Verträge hier kündigen“ unten auf jeder Seite. Der Plan läuft dann bis zum Ende des bezahlten Zeitraums.\n\nViele Grüße\n{me}",
    },
  },
  {
    id: "idea",
    title: { en: "Thanks for the idea", de: "Danke für die Idee" },
    body: {
      en: "Hi {name},\n\nthat is a good idea, thank you. On our page “Ideas” others can vote for it, so we see how many people want it.\n\nKind regards\n{me}",
      de: "Hallo {name},\n\ngute Idee, danke. Auf unserer Seite „Ideen“ können andere dafür stimmen, dann sehen wir, wie viele sie sich wünschen.\n\nViele Grüße\n{me}",
    },
  },
]

export const fillSnippet = (body: string, name: string, me: string) => body.replaceAll("{name}", () => name).replaceAll("{me}", () => me)
