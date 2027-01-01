import type { LegalLanguage } from "./types"

/**
 * One plain sentence or two per section, shown above the legal text. They only help with reading.
 * The withdrawal notice has none: it follows the statutory model, and nothing may be added to it.
 */
type Short = Record<string, Record<LegalLanguage, string>>

const terms: Short = {
  geltung: { de: "Diese Regeln gelten für Bot, Control Panel, Forum und Blog. Vertragspartner ist der Anbieter aus dem Impressum.", en: "These rules apply to the bot, the control panel, the forum and the blog. Your contract is with the provider named in the legal notice." },
  leistungen: { de: "Der Bot spielt Musik aus fremden Quellen. Ob es dort ein bestimmtes Lied gibt, können wir nicht versprechen.", en: "The bot plays music from sources that are not ours. We cannot promise that a certain song is there." },
  alter: { de: "Kostenlos ab 16, bezahlte Pläne ab 18.", en: "Free from 16, paid plans from 18." },
  vertragsschluss: { de: "Erst der letzte Klick bei Stripe ist eine Bestellung. Die Bestätigung mit diesen AGB kommt per E-Mail. Deutsch und Englisch gelten beide.", en: "Only the last click at Stripe is an order. The confirmation with these terms comes by email. German and English both apply." },
  preise: { de: "Du zahlst im Voraus für einen Monat oder ein Jahr, zum Preis bei der Bestellung.", en: "You pay in advance for a month or a year, at the price shown when you order." },
  verfuegbarkeit: { de: "Fällt etwas aus, kümmern wir uns so schnell wie möglich. Anfragen beantworten wir in der Regel binnen 2 Werktagen.", en: "If something fails, we look after it as fast as we can. We usually answer within 2 working days." },
  laufzeit: { de: "Monatlich: kündbar bis zum Ende des Monats. Jährlich: nach einem Jahr geht es monatlich weiter. Kündigen kannst du ohne Anmeldung, der Knopf steht unten auf jeder Seite.", en: "Monthly: you can cancel until the end of the month. Yearly: after one year it goes on monthly. You can cancel without signing in, the button is at the bottom of every page." },
  widerruf: { de: "Als Verbraucher kannst du 14 Tage lang widerrufen.", en: "As a consumer you can withdraw for 14 days." },
  unterstuetzen: { de: "Wer uns Geld schenkt, bekommt dafür nichts, auch keine Spendenquittung.", en: "Whoever gives us money gets nothing in return, and no donation receipt either." },
  pflichten: { de: "Halte dich an die Gesetze und an die Regeln von Discord. Für das, was du abspielst, bist du verantwortlich.", en: "Keep to the law and to the rules of Discord. You are responsible for what you play." },
  inhalte: { de: "Keine Beleidigungen, kein Spam, keine fremden Daten. Löschen wir etwas, sagen wir dir warum, und du kannst widersprechen.", en: "No insults, no spam, no data of other people. If we delete something, we tell you why, and you can object." },
  nutzungsrechte: { de: "Den Code kann jeder lesen und ändern. Wer eine eigene Kopie öffentlich betreibt, braucht eine Lizenz. Name und Logo gehören nicht dazu.", en: "Everybody can read and change the code. Whoever runs a copy of their own in public needs a licence. The name and the logo are not part of that." },
  gewaehrleistung: { de: "Funktioniert etwas nicht, hast du die Rechte aus dem Gesetz. Updates spielen wir selbst ein.", en: "If something does not work, you have the rights that the law gives you. We install updates ourselves." },
  "aenderungen-dienst": { de: "Wird ein bezahlter Plan durch eine Änderung spürbar schlechter, erfährst du es mindestens 30 Tage vorher und kannst kostenlos aussteigen.", en: "If a change makes a paid plan noticeably worse, we tell you at least 30 days before, and you can leave at no cost." },
  sperrung: { de: "Sperren gibt es nur bei schweren Verstößen, Gefahr oder langem Zahlungsverzug, und nur so weit wie nötig.", en: "We only block for serious breaches, danger or long overdue payments, and only as far as needed." },
  haftung: { de: "Für Vorsatz, grobe Fahrlässigkeit und Verletzungen von Menschen haften wir voll, bei leichter Fahrlässigkeit nur begrenzt.", en: "We are fully liable for intent, gross negligence and injuries to people, and only to a limited extent for slight negligence." },
  datenschutz: { de: "Was wir mit Daten machen, steht auf einer eigenen Seite.", en: "What we do with data has its own page." },
  "aenderungen-agb": { de: "Neue Regeln für bezahlte Verträge gelten nur, wenn du zustimmst.", en: "New rules for paid contracts only apply if you agree." },
  streitbeilegung: { de: "An einer Schlichtungsstelle nehmen wir nicht teil.", en: "We do not take part in dispute resolution before a consumer body." },
  schluss: { de: "Es gilt deutsches Recht. Den Schutz deines Heimatlandes verlierst du als Verbraucher nicht.", en: "German law applies. As a consumer you keep the protection of your home country." },
}

const privacy: Short = {
  verantwortlicher: { de: "Hier stehen Name und Adresse von dem, der für deine Daten verantwortlich ist.", en: "Name and address of whoever is responsible for your data." },
  ueberblick: { de: "Wir verkaufen keine Daten und zeigen keine fremde Werbung.", en: "We do not sell data and do not show advertising of others." },
  hosting: { de: "Der Server steht in Deutschland oder der EU. Bei jedem Aufruf fällt deine IP-Adresse an, im Zugriffsprotokoll bleibt sie 7 Tage.", en: "The server is in Germany or the EU. Every visit involves your IP address, and it stays in the access log for 7 days." },
  konto: { de: "Du meldest dich mit Discord an. Wir bekommen Name, Bild, E-Mail-Adresse und deine Serverliste, nie dein Passwort.", en: "You sign in with Discord. We get your name, picture, email address and list of servers, never your password." },
  "sicherheit-konto": { de: "Wir merken uns Anmeldungen, damit du fremde Zugriffe erkennst. Die IP-Adresse kürzen wir.", en: "We remember sign-ins so that you can notice strangers. We shorten the IP address." },
  bot: { de: "Der Bot verarbeitet Befehle, Warteschlangen und Einstellungen. Ob er auf Spiele reagiert oder andere Dienste verbindet, entscheidest du.", en: "The bot handles commands, queues and settings. Whether it reacts to games or connects other services is up to you." },
  zahlungen: { de: "Bezahlt wird bei Stripe. Vollständige Karten- oder Kontodaten sehen wir nicht. Rechnungen müssen wir 8 Jahre aufheben.", en: "You pay at Stripe. We do not see full card or account details. We have to keep invoices for 8 years." },
  kontakt: { de: "Was du uns schreibst, heben wir 12 Monate auf, bei Verträgen länger.", en: "We keep what you write to us for 12 months, longer if it concerns a contract." },
  forum: { de: "Beiträge sind öffentlich. Dein Profil ist versteckt, bis du es zeigst.", en: "Posts are public. Your profile is hidden until you show it." },
  emails: { de: "Newsletter und Mitteilungen gibt es nur, wenn du sie willst. Abmelden geht jederzeit.", en: "You only get the newsletter and notifications if you want them. You can stop them at any time." },
  reichweite: { de: "Wir zählen Besuche nur, wenn du zustimmst, und auf unserem eigenen Server.", en: "We only count visits if you agree, and we do it on our own server." },
  geraet: { de: "In der Tabelle steht alles, was wir auf deinem Gerät speichern. Werbe-Cookies sind nicht dabei.", en: "The table lists everything we store on your device. There are no advertising cookies." },
  "discord-anzeige": { de: "Die Zahl der Leute auf unserem Discord-Server holt unser Server. Dein Browser spricht dafür nicht mit Discord.", en: "Our server fetches how many people are on our Discord server. Your browser does not talk to Discord for that." },
  github: { de: "Was du auf GitHub schreibst, ist dort öffentlich.", en: "What you write on GitHub is public there." },
  empfaenger: { de: "Diese Firmen bekommen Daten, und das ist der Grund dafür.", en: "These companies receive data, and this is why." },
  drittlaender: { de: "Einige dieser Firmen sitzen in den USA. Hier steht, warum das erlaubt ist.", en: "Some of these companies are in the USA. This says why that is allowed." },
  rechte: { de: "Du kannst deine Daten ansehen, herunterladen, berichtigen und löschen, das meiste direkt im Konto.", en: "You can see, download, correct and delete your data, most of it directly in your account." },
  beschwerde: { de: "Bist du unzufrieden, kannst du dich bei einer Behörde beschweren.", en: "If you are not satisfied, you can complain to an authority." },
  alter: { de: "Kostenlos ab 16, bezahlte Pläne ab 18.", en: "Free from 16, paid plans from 18." },
  automatisiert: { de: "Kein Computer entscheidet allein etwas Wichtiges über dich.", en: "No computer decides anything important about you on its own." },
  aenderungen: { de: "Ändert sich etwas, steht es hier.", en: "If something changes, it stands here." },
}

export const SHORT = { terms, privacy } as const
