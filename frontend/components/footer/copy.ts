/** Texts and links at the foot of the page. */
import { Mail } from "lucide-react"
import { FaLinkedin } from "react-icons/fa"
import { SiGithub, SiGitlab, SiInstagram, SiTwitch, SiX, SiYoutube } from "react-icons/si"
import { SUPPORT_EMAIL } from "@/lib/legal/company"

export type FooterText = (typeof COPY)["en"]

export const COPY = {
  de: {
    consentSettings: "Datenschutz-Einstellungen",
    supportButton: "Unterstützen",
    supportOpening: "Stripe wird geöffnet …",
    noReceipt: "Freiwillig, keine Spendenquittung",
    dialogTitle: "VectoBeat unterstützen",
    dialogText:
      "Du zahlst einen frei gewählten Betrag über Stripe. Die Zahlung ist freiwillig, du bekommst dafür keinen Plan und keine Leistung. Eine Spendenquittung stellen wir nicht aus.",
    amount: "Betrag in EUR",
    receiptEmail: "E-Mail für den Zahlungsbeleg",
    prefilled: "(aus deinem Konto)",
    name: "Name (optional)",
    namePlaceholder: "Dein Name",
    cancel: "Abbrechen",
    continue: "Weiter zu Stripe",
    creating: "Bezahlseite wird erstellt …",
    errors: {
      amount: "Bitte gib einen gültigen Betrag ein.",
      minimum: "Der Mindestbetrag ist 0,50 €.",
      email: "Bitte gib eine gültige E-Mail-Adresse für den Zahlungsbeleg ein.",
      noLink: "Die Bezahlseite konnte nicht erstellt werden.",
    },
  },
  en: {
    consentSettings: "Privacy settings",
    supportButton: "Support us",
    supportOpening: "Opening Stripe …",
    noReceipt: "Voluntary, no donation receipt",
    dialogTitle: "Support VectoBeat",
    dialogText:
      "You pay an amount of your choice via Stripe. The payment is voluntary; you get no plan and no service for it. We do not issue donation receipts.",
    amount: "Amount in EUR",
    receiptEmail: "Email for the payment receipt",
    prefilled: "(from your account)",
    name: "Name (optional)",
    namePlaceholder: "Your name",
    cancel: "Cancel",
    continue: "Continue to Stripe",
    creating: "Creating payment page …",
    errors: {
      amount: "Please enter a valid amount.",
      minimum: "The minimum amount is €0.50.",
      email: "Please enter a valid email address for the payment receipt.",
      noLink: "The payment page could not be created.",
    },
  },
}

export const SOCIALS = [
  { Icon: SiYoutube, href: "https://youtube.com/@vectode", label: "YouTube" },
  { Icon: SiTwitch, href: "https://twitch.tv/VectoDE", label: "Twitch" },
  { Icon: SiInstagram, href: "https://www.instagram.com/vecto_de", label: "Instagram" },
  { Icon: SiX, href: "https://x.com/vecto_de", label: "X" },
  { Icon: SiGithub, href: "https://github.com/UplyTech/VectoBeat", label: "GitHub" },
  { Icon: SiGitlab, href: "https://gitlab.com/timhauke99", label: "GitLab" },
  { Icon: FaLinkedin, href: "https://www.linkedin.com/in/tim-hauke-b3b24b2b5/", label: "LinkedIn" },
  { Icon: Mail, href: `mailto:${SUPPORT_EMAIL}`, label: SUPPORT_EMAIL },
]
