/**
 * Texts of the consent banner in German and English (review M2). The button
 * names match the privacy policy (§ 11: "Akzeptieren" / "Accept"). Panel
 * copy uses "du". Decline and accept look the same, so neither is pushed.
 */
export const COOKIE_BANNER_COPY = {
  de: {
    eyebrow: "Datenschutz-Einstellungen",
    title: "Reichweitenmessung erlauben?",
    intro:
      "Notwendige Speicherungen für Anmeldung, Sitzung und deine Auswahl hier laufen immer. Die Reichweitenmessung zählt Seitenaufrufe auf unserem eigenen Server, ohne Dritte und ohne Werbung. Ohne deine Einwilligung messen wir nichts.",
    manageBefore: "Ändern kannst du deine Wahl jederzeit über „Datenschutz-Einstellungen“ unten auf jeder Seite oder unter",
    manageAccount: "Konto → Datenschutz",
    manageMiddle: ". Mehr dazu in der",
    privacyLink: "Datenschutzerklärung",
    essentialTitle: "Notwendig",
    essentialBadge: "Immer aktiv",
    essentialText: "Anmeldung mit Discord, Sitzung, Schutz des Anmeldevorgangs und Speicherung dieser Auswahl. Nicht abschaltbar.",
    analyticsTitle: "Reichweitenmessung",
    analyticsText:
      "Seite, verweisende Seite, Land, Browserkennung und Zeitpunkt. Statt deiner IP-Adresse speichern wir einen pseudonymen Prüfwert (HMAC). Speicherdauer 14 Monate.",
    analyticsOn: "An",
    analyticsOff: "Aus",
    effectNote: "Deine Wahl gilt sofort. Bist du angemeldet, speichern wir sie auch im Konto, damit sie auf allen Geräten gilt.",
    decline: "Ablehnen",
    save: "Auswahl speichern",
    accept: "Akzeptieren",
    syncError: "Deine Auswahl wurde nicht gespeichert. Bitte versuche es gleich noch einmal.",
  },
  en: {
    eyebrow: "Privacy settings",
    title: "Allow audience measurement?",
    intro:
      "Storage needed for sign-in, your session and your choice here always runs. Audience measurement counts page views on our own server, without third parties and without ads. Without your consent we measure nothing.",
    manageBefore: "You can change your choice at any time via \"Privacy settings\" at the bottom of every page or under",
    manageAccount: "Account → Privacy",
    manageMiddle: ". More in our",
    privacyLink: "privacy policy",
    essentialTitle: "Necessary",
    essentialBadge: "Always on",
    essentialText: "Discord sign-in, session, protection of the sign-in process and storing this choice. Cannot be switched off.",
    analyticsTitle: "Audience measurement",
    analyticsText:
      "Page, referring page, country, browser identifier and time. Instead of your IP address we store a pseudonymous value (HMAC). Kept for 14 months.",
    analyticsOn: "On",
    analyticsOff: "Off",
    effectNote: "Your choice applies at once. If you are signed in, we also store it in your account so it applies on all devices.",
    decline: "Decline",
    save: "Save selection",
    accept: "Accept",
    syncError: "Your choice was not saved. Please try again in a moment.",
  },
} as const
