/**
 * Texts of the consent question in German and English (review M2). The button
 * names match the privacy policy (§ 11: "Akzeptieren" / "Accept"). Panel
 * copy uses "du". Decline and accept look the same, so neither is pushed.
 */
export const COOKIE_BANNER_COPY = {
  de: {
    title: "Dürfen wir mitzählen?",
    intro:
      "Wir wüssten gern, welche Seiten genutzt werden. Ohne Werbung und ohne Dritte, nur auf unserem Server. Ohne dein Ja messen wir nichts. Anmelden und Bezahlen klappt auch so.",
    details:
      "Gezählt werden Seite, verweisende Seite, Land, Browserkennung und Zeitpunkt, für 14 Monate. Statt deiner IP-Adresse speichern wir einen pseudonymen Prüfwert.",
    change: "Ändern kannst du das jederzeit unten auf jeder Seite unter „Datenschutz-Einstellungen“.",
    privacyLink: "Datenschutzerklärung",
    decline: "Ablehnen",
    accept: "Akzeptieren",
    syncError: "Deine Auswahl wurde nicht gespeichert. Bitte versuch es gleich noch einmal.",
  },
  en: {
    title: "May we count along?",
    intro:
      "We would like to know which pages people use. No ads and no third parties, only on our own server. Without your yes we measure nothing. Sign-in and payment work either way.",
    details:
      "We count the page, referring page, country, browser identifier and time, and keep them for 14 months. Instead of your IP address we store a pseudonymous value.",
    change: "You can change this at any time at the bottom of every page under “Privacy settings”.",
    privacyLink: "Privacy policy",
    decline: "Decline",
    accept: "Accept",
    syncError: "Your choice was not saved. Please try again in a moment.",
  },
}
