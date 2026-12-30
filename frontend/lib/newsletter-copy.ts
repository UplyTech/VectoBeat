import type { UiLanguage } from "./ui-language"

/** Texts of the newsletter sign-up box (review L5). German uses "du" like the rest of the UI. */
export type NewsletterCopy = {
  label: string
  title: string
  description: string
  nameLabel: string
  namePlaceholder: string
  emailLabel: string
  emailPlaceholder: string
  submitIdle: string
  submitLoading: string
  success: string
  error: string
  noteBefore: string
  privacyLink: string
  noteAfter: string
}

export const NEWSLETTER_COPY: Record<UiLanguage, NewsletterCopy> = {
  de: {
    label: "Newsletter",
    title: "Neues von VectoBeat per Mail",
    description: "Freitags eine Mail mit den neuen Artikeln im Blog. Ab und zu schreiben wir dir, was am Bot neu ist.",
    nameLabel: "Name (freiwillig)",
    namePlaceholder: "Name (freiwillig)",
    emailLabel: "E-Mail-Adresse",
    emailPlaceholder: "du@beispiel.de",
    submitIdle: "Anmelden",
    submitLoading: "Wird gesendet …",
    success: "Fast geschafft: Wir haben dir eine Mail geschickt. Bestätige mit dem Link darin, sonst passiert nichts.",
    error: "Die Anmeldung hat gerade nicht geklappt. Bitte versuch es später noch einmal.",
    noteBefore: "Du bekommst zuerst eine Bestätigungsmail, jede Ausgabe hat einen Abmeldelink. Einzelheiten stehen in der ",
    privacyLink: "Datenschutzerklärung",
    noteAfter: ".",
  },
  en: {
    label: "Newsletter",
    title: "VectoBeat news by email",
    description: "On Fridays one email with the new articles in the blog. Now and then we write to you about what is new in the bot.",
    nameLabel: "Name (optional)",
    namePlaceholder: "Name (optional)",
    emailLabel: "Email address",
    emailPlaceholder: "you@example.com",
    submitIdle: "Subscribe",
    submitLoading: "Sending…",
    success: "Almost done: we sent you an email. Confirm with the link in it, otherwise nothing happens.",
    error: "Subscribing did not work right now. Please try again later.",
    noteBefore: "We send a confirmation email first, and every issue has an unsubscribe link. Details are in the ",
    privacyLink: "privacy policy",
    noteAfter: ".",
  },
}
