import type { Words } from "@/lib/i18n/translate"

/**
 * Every environment variable VectoBeat reads, in one place (docs/settings.md).
 * SETTINGS are kept encrypted in the database and changed in the Control Panel.
 * FIXED stay in the .env, each with the reason. No values and no server code in here,
 * the page of the team reads this file too.
 */
export const SETTING_AREAS = ["mail", "payments", "discord", "community", "music", "alerts", "connections", "tools", "uplytech", "operation"] as const
export type SettingArea = (typeof SETTING_AREAS)[number]
export type Reader = "website" | "bot"
export type SettingType = "text" | "switch" | "number" | "url" | "email" | "choice" | "date" | "json"

export type Setting = {
  key: string
  area: SettingArea
  type: SettingType
  name: Words
  help: Words
  /** Never shown again once it is saved. */
  secret?: boolean
  readBy: Reader[]
  /** Who has to start again before a change counts. */
  restart?: Reader[]
  /** What counts while nothing is entered, as the code that reads it has it. */
  standard?: string
  options?: string[]
  min?: number
  max?: number
  /** The whole value has to match. */
  pattern?: RegExp
  /** Older names of the same value, only for taking over the .env. */
  aliases?: string[]
  /** For a secret: the addresses it is sent to. When one changes, the secret has to be entered again. */
  goesTo?: string[]
  /** Hosts in our own network are fine too, e.g. for Lavalink. */
  ownNetwork?: boolean
  /** Asked before the switch goes on. */
  ask?: Words
}

const WEB: Reader[] = ["website"]
const BOT: Reader[] = ["bot"]
const BOTH: Reader[] = ["website", "bot"]
/** Read by the bot once at its start. */
const AT_START = { readBy: BOT, restart: BOT }
const SNOWFLAKE = /\d{15,21}/
const HOST = /[a-z0-9]([a-z0-9.\-_]*[a-z0-9])?|\[?[0-9a-f:]+\]?/i
const DISCORD_WEBHOOK = /https:\/\/((ptb|canary)\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+/

export const SETTINGS: Setting[] = [
  // ------------------------------------------------------------------ mail
  { key: "SMTP_HOST", area: "mail", type: "text", pattern: HOST, ownNetwork: true, readBy: WEB, name: { en: "Outgoing mail server", de: "Server für ausgehende Mails" }, help: { en: "Without server, user and password no mail goes out.", de: "Ohne Server, Benutzer und Passwort geht keine Mail raus." } },
  { key: "SMTP_PORT", area: "mail", type: "number", min: 1, max: 65535, standard: "587", readBy: WEB, name: { en: "Port for outgoing mail", de: "Port für ausgehende Mails" }, help: { en: "Mostly 465 with encryption from the start, or 587.", de: "Meist 465 mit Verschlüsselung von Anfang an, sonst 587." } },
  { key: "SMTP_SECURE", area: "mail", type: "switch", standard: "false", readBy: WEB, name: { en: "Encrypted from the start", de: "Von Anfang an verschlüsselt" }, help: { en: "On for port 465, off for port 587.", de: "An bei Port 465, aus bei Port 587." } },
  { key: "SMTP_USER", area: "mail", type: "text", readBy: WEB, name: { en: "User for outgoing mail", de: "Benutzer für ausgehende Mails" }, help: { en: "Mostly the whole mail address.", de: "Meist die ganze Mailadresse." } },
  { key: "SMTP_PASS", area: "mail", type: "text", secret: true, goesTo: ["SMTP_HOST"], readBy: WEB, name: { en: "Password for outgoing mail", de: "Passwort für ausgehende Mails" }, help: { en: "Belongs to the user above.", de: "Gehört zum Benutzer darüber." } },
  { key: "SMTP_FROM", area: "mail", type: "text", pattern: /([^<>]{1,100}<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?/, standard: "VectoBeat <support@uplytech.de>", readBy: WEB, name: { en: "Sender", de: "Absender" }, help: { en: "This is who our mails come from, for example VectoBeat <support@uplytech.de>.", de: "Von wem unsere Mails kommen, zum Beispiel VectoBeat <support@uplytech.de>." } },
  { key: "SUPPORT_IMAP_HOST", area: "mail", type: "text", pattern: HOST, ownNetwork: true, readBy: WEB, name: { en: "Server of the support mailbox", de: "Server des Support-Postfachs" }, help: { en: "Incoming mails are read here every five minutes (IMAP).", de: "Hier werden alle fünf Minuten die eingehenden Mails gelesen (IMAP)." } },
  { key: "SUPPORT_IMAP_PORT", area: "mail", type: "number", min: 1, max: 65535, standard: "993", readBy: WEB, name: { en: "Port of the support mailbox", de: "Port des Support-Postfachs" }, help: { en: "993 is encrypted from the start, 143 becomes encrypted afterwards.", de: "993 ist von Anfang an verschlüsselt, 143 erst danach." } },
  { key: "SUPPORT_IMAP_USER", area: "mail", type: "text", readBy: WEB, name: { en: "User of the support mailbox", de: "Benutzer des Support-Postfachs" }, help: { en: "Mostly the whole mail address.", de: "Meist die ganze Mailadresse." } },
  { key: "SUPPORT_IMAP_PASSWORD", area: "mail", type: "text", secret: true, goesTo: ["SUPPORT_IMAP_HOST"], readBy: WEB, name: { en: "Password of the support mailbox", de: "Passwort des Support-Postfachs" }, help: { en: "The mailbox is only read, nothing is changed in it.", de: "Das Postfach wird nur gelesen, darin ändert sich nichts." } },
  { key: "SUPPORT_MAIL_ADDRESS", area: "mail", type: "email", readBy: WEB, name: { en: "Address for answers", de: "Adresse für Antworten" }, help: { en: "Only if it is not the same as the user of the mailbox.", de: "Nur nötig, wenn sie anders ist als der Benutzer des Postfachs." } },
  { key: "SUCCESS_POD_EMAIL", area: "mail", type: "email", readBy: WEB, name: { en: "Address for requests of large servers", de: "Adresse für Anfragen großer Server" }, help: { en: "Without it they go to the sender above.", de: "Ohne sie gehen Anfragen an den Absender." } },
  { key: "NEWSLETTER_SAMPLE_EMAIL", area: "mail", type: "email", readBy: WEB, name: { en: "Sample of each newsletter to", de: "Muster jedes Newsletters an" }, help: { en: "Gets each newsletter in addition, to look at it.", de: "Bekommt jeden Newsletter zusätzlich, zum Ansehen." } },

  // ------------------------------------------------------------------ payments
  { key: "PAYMENTS_ENABLED", area: "payments", type: "switch", standard: "false", readBy: BOTH, name: { en: "Sell plans", de: "Pläne verkaufen" }, help: { en: "Off, nobody can buy a plan. Running plans go on either way.", de: "Ist das aus, kann niemand einen Plan kaufen. Laufende Pläne laufen in jedem Fall weiter." }, ask: { en: "From then on people pay real money. Company data, terms and tax have to be right before that, otherwise you are liable.", de: "Ab dann bezahlen Leute echtes Geld. Unternehmensdaten, AGB und Steuern müssen vorher stimmen, sonst haftest du dafür." } },
  { key: "STRIPE_SECRET_KEY", area: "payments", type: "text", secret: true, pattern: /(sk|rk)_(test|live)_\w+/, readBy: WEB, name: { en: "Secret key of Stripe", de: "Geheimer Schlüssel von Stripe" }, help: { en: "From the Stripe dashboard under Developers. It begins with sk_ or rk_.", de: "Aus dem Stripe-Dashboard unter Entwickler. Er beginnt mit sk_ oder rk_." } },
  { key: "STRIPE_WEBHOOK_SECRET", area: "payments", type: "text", secret: true, pattern: /whsec_\S+/, readBy: WEB, name: { en: "Key for messages from Stripe", de: "Schlüssel für Meldungen von Stripe" }, help: { en: "Shows that a message really comes from Stripe. It begins with whsec_.", de: "Zeigt, dass eine Meldung wirklich von Stripe kommt. Er beginnt mit whsec_." } },
  ...(["STARTER", "PRO"] as const).flatMap((plan): Setting[] => {
    const tier = plan === "STARTER" ? "Starter" : "Pro"
    const price = { area: "payments" as const, type: "text" as const, pattern: /price_[a-zA-Z0-9]+|\d+([.]\d+)?/, readBy: WEB, help: { en: "Price ID from Stripe, it begins with price_.", de: "Preis-ID aus Stripe, sie beginnt mit price_." } }
    return [
      { ...price, key: `STRIPE_PRICE_${plan}_MONTHLY`, name: { en: `${tier} per month`, de: `${tier} im Monat` } },
      { ...price, key: `STRIPE_PRICE_${plan}_YEARLY`, name: { en: `${tier} per year`, de: `${tier} im Jahr` } },
    ]
  }),
  { key: "STRIPE_DEFAULT_CURRENCY", area: "payments", type: "text", pattern: /[a-z]{3}/i, standard: "eur", readBy: WEB, name: { en: "Currency", de: "Währung" }, help: { en: "Three letters, for example eur.", de: "Drei Buchstaben, zum Beispiel eur." } },
  { key: "STRIPE_LOCALE", area: "payments", type: "text", pattern: /[a-z]{2}(-[a-z0-9]{2,3})?|auto/i, standard: "de", readBy: WEB, name: { en: "Language of the payment page", de: "Sprache der Bezahlseite" }, help: { en: "Counts when the browser does not name one, for example de.", de: "Gilt, wenn der Browser keine nennt, zum Beispiel de." } },
  { key: "DONATION_MIN_AMOUNT_CENTS", area: "payments", type: "number", min: 1, max: 100000, standard: "50", readBy: WEB, name: { en: "Smallest amount for support, in cents", de: "Kleinster Betrag beim Unterstützen, in Cent" }, help: { en: "Stripe takes nothing below 50 cents.", de: "Unter 50 Cent nimmt Stripe nichts an." } },
  { key: "DONATION_TITLE", area: "payments", type: "text", max: 250, standard: "VectoBeat unterstützen / Support VectoBeat", readBy: WEB, name: { en: "Title when supporting us", de: "Titel beim Unterstützen" }, help: { en: "Stands on the payment page.", de: "Steht auf der Bezahlseite." } },
  { key: "DONATION_DESCRIPTION", area: "payments", type: "text", max: 500, readBy: WEB, name: { en: "Text when supporting us", de: "Text beim Unterstützen" }, help: { en: "Has to say that there is nothing in return and no donation receipt.", de: "Muss sagen, dass es keine Gegenleistung und keine Spendenquittung gibt." } },

  // ------------------------------------------------------------------ discord
  { key: "DISCORD_TOKEN", area: "discord", type: "text", secret: true, pattern: /[\w-]+\.[\w-]+\.[\w-]+/, ...AT_START, name: { en: "Token of the bot", de: "Token des Bots" }, help: { en: "From the Discord Developer Portal under Bot. Without it the bot does not start.", de: "Aus dem Discord Developer Portal unter Bot. Ohne ihn startet der Bot nicht." } },
  { key: "EXTRA_BOT_TOKENS", area: "discord", type: "text", secret: true, ...AT_START, name: { en: "Tokens of further bots", de: "Tokens weiterer Bots" }, help: { en: "For music in several voice channels at once, separated by commas.", de: "Für Musik in mehreren Sprachkanälen gleichzeitig, mit Kommas getrennt." } },
  { key: "DISCORD_INTERACTIONS_PUBLIC_KEY", area: "discord", type: "text", pattern: /[a-f0-9]{64}/i, aliases: ["DISCORD_PUBLIC_KEY", "NEXT_PUBLIC_DISCORD_PUBLIC_KEY"], readBy: WEB, name: { en: "Public key of the app", de: "Öffentlicher Schlüssel der App" }, help: { en: "Shows that a request really comes from Discord. In the Developer Portal under General Information.", de: "Zeigt, dass eine Anfrage wirklich von Discord kommt. Im Developer Portal unter General Information." } },
  { key: "BOT_MESSAGE_CONTENT", area: "discord", type: "switch", standard: "true", ...AT_START, name: { en: "Read messages for commands such as !play", de: "Nachrichten lesen für Befehle wie !play" }, help: { en: "Needs the Message Content Intent at Discord. Without it only slash commands work.", de: "Braucht den Message Content Intent bei Discord. Ohne ihn gehen nur Slash-Befehle." } },
  { key: "BOT_INTENTS_MEMBERS", area: "discord", type: "switch", standard: "true", ...AT_START, name: { en: "See members of servers", de: "Mitglieder der Server sehen" }, help: { en: "Needs the Server Members Intent at Discord.", de: "Braucht den Server Members Intent bei Discord." } },
  { key: "BOT_PRESENCES", area: "discord", type: "switch", standard: "false", ...AT_START, name: { en: "Rules that begin with a game", de: "Regeln, die mit einem Spiel beginnen" }, help: { en: "Needs the Presence Intent at Discord. The bot then sees what people are playing.", de: "Braucht den Presence Intent bei Discord. Der Bot sieht dann, was Leute gerade spielen." } },
  { key: "DISCORD_BOT_LIST_TOKEN", area: "discord", type: "text", secret: true, ...AT_START, name: { en: "Token of discordbotlist.com", de: "Token von discordbotlist.com" }, help: { en: "Then the bot reports there how many servers it is on.", de: "Damit meldet der Bot dort, auf wie vielen Servern er ist." } },

  // ------------------------------------------------------------------ community
  { key: "COMMUNITY_GUILD_ID", area: "community", type: "text", pattern: SNOWFLAKE, readBy: BOTH, restart: BOT, name: { en: "Our Discord server", de: "Unser Discord-Server" }, help: { en: "ID of the server. Only its members write in the forum.", de: "ID des Servers. Nur wer dort Mitglied ist, schreibt im Forum." } },
  { key: "COMMUNITY_FORUM_CHANNEL_ID", area: "community", type: "text", pattern: SNOWFLAKE, ...AT_START, name: { en: "Channel for the forum", de: "Kanal für das Forum" }, help: { en: "ID of the channel. Empty: nothing is posted.", de: "ID des Kanals. Leer: Es wird nichts gepostet." } },
  { key: "COMMUNITY_IDEAS_CHANNEL_ID", area: "community", type: "text", pattern: SNOWFLAKE, ...AT_START, name: { en: "Channel for ideas", de: "Kanal für Ideen" }, help: { en: "ID of the channel. Empty: nothing is posted.", de: "ID des Kanals. Leer: Es wird nichts gepostet." } },
  { key: "COMMUNITY_EVENTS_CHANNEL_ID", area: "community", type: "text", pattern: SNOWFLAKE, ...AT_START, name: { en: "Channel for events", de: "Kanal für Events" }, help: { en: "ID of the channel. Empty: nothing is posted.", de: "ID des Kanals. Leer: Es wird nichts gepostet." } },
  { key: "COMMUNITY_BLOG_CHANNEL_ID", area: "community", type: "text", pattern: SNOWFLAKE, ...AT_START, name: { en: "Channel for new articles", de: "Kanal für neue Artikel" }, help: { en: "ID of the channel. Empty: nothing is posted.", de: "ID des Kanals. Leer: Es wird nichts gepostet." } },
  { key: "COMMUNITY_ROLES", area: "community", type: "text", pattern: /[\w-]+:\d{15,21}(\s*,\s*[\w-]+:\d{15,21})*/, ...AT_START, name: { en: "Roles that the bot gives out", de: "Rollen, die der Bot vergibt" }, help: { en: "Name and ID of the role, for example helper:123, separated by commas.", de: "Name und ID der Rolle, zum Beispiel helper:123, mit Kommas getrennt." } },
  { key: "OWNER_NOTE", area: "community", type: "text", pattern: /[a-z0-9-]{1,40}/, ...AT_START, name: { en: "One message to all owners of servers", de: "Einmalige Nachricht an alle Serverbesitzer" }, help: { en: "A short name for the occasion, for example new-look. Each person gets it once.", de: "Ein kurzer Name für den Anlass, zum Beispiel new-look. Jeder bekommt sie einmal." } },
  { key: "LAUNCH_AT", area: "community", type: "date", readBy: WEB, name: { en: "Start of VectoBeat", de: "Start von VectoBeat" }, help: { en: "From then on the first 100 servers can take a month of Pro. For example 2027-02-01T18:00:00+01:00.", de: "Ab dann können sich die ersten 100 Server einen Monat Pro holen. Zum Beispiel 2027-02-01T18:00:00+01:00." } },
  { key: "TEST_PHASE_ENDS", area: "community", type: "date", readBy: WEB, name: { en: "End of the test phase", de: "Ende der Testphase" }, help: { en: "Until then testers have Pro. Empty: each tester has Pro for 60 days.", de: "So lange haben Tester Pro. Leer: Jeder Tester hat 60 Tage Pro." } },
  { key: "COMMUNITY_TRIAL_DAYS", area: "community", type: "switch", standard: "false", readBy: WEB, name: { en: "Exchange points for Pro days early", de: "Punkte schon jetzt gegen Pro-Tage tauschen" }, help: { en: "Counts only until plans are sold.", de: "Gilt nur, bis Pläne verkauft werden." } },
  { key: "TRUSTPILOT_URL", area: "community", type: "url", readBy: WEB, name: { en: "Our page at Trustpilot", de: "Unsere Seite bei Trustpilot" }, help: { en: "Empty hides the link under Reviews.", de: "Leer blendet den Link bei den Bewertungen aus." } },
  { key: "TOPGG_URL", area: "community", type: "url", readBy: WEB, name: { en: "Our page at top.gg", de: "Unsere Seite bei top.gg" }, help: { en: "Empty hides the link under Reviews.", de: "Leer blendet den Link bei den Bewertungen aus." } },
  { key: "GRIDINSOFT_URL", area: "community", type: "url", readBy: WEB, name: { en: "Our domain at Gridinsoft", de: "Unsere Domain bei Gridinsoft" }, help: { en: "The page with the result for our domain. Empty hides the link under Reviews. Enter it only once that result really exists.", de: "Die Seite mit dem Ergebnis zu unserer Domain. Leer blendet den Link bei den Bewertungen aus. Nur eintragen, wenn es das Ergebnis wirklich gibt." } },

  // ------------------------------------------------------------------ music
  { key: "YOUTUBE_ENABLED", area: "music", type: "switch", standard: "false", readBy: BOT, name: { en: "Music from YouTube", de: "Musik von YouTube" }, help: { en: "Off, the bot neither searches nor plays on YouTube and takes SoundCloud instead. Playlists and queues stay as they are.", de: "Ist das aus, sucht und spielt der Bot nicht über YouTube und nimmt stattdessen SoundCloud. Playlists und Warteschlangen bleiben, wie sie sind." }, ask: { en: "YouTube does not allow bots to play its music. Google can demand that you stop, and Discord can block the bot. Other music bots have already been shut down for this.", de: "YouTube erlaubt Bots nicht, seine Musik abzuspielen. Google kann verlangen, dass du aufhörst, und Discord kann den Bot sperren. Andere Musikbots mussten deshalb schon schließen." } },
  { key: "LAVALINK_NODES", area: "music", type: "json", secret: true, ...AT_START, name: { en: "Music servers as a list", de: "Musikserver als Liste" }, help: { en: "Several Lavalink servers as JSON, each with name, host, port, password, https and region, the password is required. Goes before the single values below.", de: "Mehrere Lavalink-Server als JSON, jeder mit name, host, port, password, https und region, das Passwort ist Pflicht. Geht vor den einzelnen Werten darunter." } },
  { key: "LAVALINK_HOST", area: "music", type: "text", pattern: HOST, ownNetwork: true, standard: "lavalink", ...AT_START, name: { en: "Address of the music server", de: "Adresse des Musikservers" }, help: { en: "The Lavalink server that fetches and sends the music.", de: "Der Lavalink-Server, der die Musik holt und sendet." } },
  { key: "LAVALINK_PORT", area: "music", type: "number", min: 1, max: 65535, standard: "2333", ...AT_START, name: { en: "Port of the music server", de: "Port des Musikservers" }, help: { en: "Mostly 2333, with https 443.", de: "Meist 2333, mit https 443." } },
  { key: "LAVALINK_PASSWORD", area: "music", type: "text", secret: true, goesTo: ["LAVALINK_HOST"], ...AT_START, name: { en: "Password of the music server", de: "Passwort des Musikservers" }, help: { en: "Without a password of your own the bot does not start.", de: "Ohne eigenes Passwort startet der Bot nicht." } },
  { key: "LAVALINK_HTTPS", area: "music", type: "switch", standard: "false", ...AT_START, name: { en: "Music server with https", de: "Musikserver mit https" }, help: { en: "On when the server is not in our own network.", de: "An, wenn der Server nicht im eigenen Netz steht." } },
  { key: "LAVALINK_NAME", area: "music", type: "text", pattern: /[\w.-]{1,60}/, standard: "main", ...AT_START, name: { en: "Name of the music server", de: "Name des Musikservers" }, help: { en: "Appears in the log.", de: "Taucht im Protokoll auf." } },
  { key: "LAVALINK_REGION", area: "music", type: "text", pattern: /[\w.-]{1,40}/, standard: "eu", ...AT_START, name: { en: "Region of the music server", de: "Region des Musikservers" }, help: { en: "For example eu or us.", de: "Zum Beispiel eu oder us." } },
  { key: "SPOTIFY_CLIENT_ID", area: "music", type: "text", ...AT_START, name: { en: "Client ID of Spotify", de: "Client-ID von Spotify" }, help: { en: "Only for plugins that ask Spotify themselves.", de: "Nur für Plugins, die Spotify selbst fragen." } },
  { key: "SPOTIFY_CLIENT_SECRET", area: "music", type: "text", secret: true, ...AT_START, name: { en: "Client secret of Spotify", de: "Client-Secret von Spotify" }, help: { en: "Belongs to the client ID.", de: "Gehört zur Client-ID." } },
  { key: "AUTOPLAY_DISCOVERY_LIMIT", area: "music", type: "number", min: 1, max: 50, standard: "10", ...AT_START, name: { en: "Songs to choose from for autoplay", de: "Auswahl für Autoplay" }, help: { en: "From how many songs the bot picks the next one.", de: "Aus wie vielen Liedern der Bot das nächste aussucht." } },
  { key: "AUTOPLAY_RANDOM_PICK", area: "music", type: "switch", standard: "true", ...AT_START, name: { en: "Autoplay picks at random", de: "Autoplay wählt zufällig" }, help: { en: "Off, it always takes the best match.", de: "Ist das aus, nimmt er immer den besten Treffer." } },
  { key: "CROSSFADE_ENABLED", area: "music", type: "switch", standard: "true", ...AT_START, name: { en: "Crossfade between songs", de: "Lieder ineinander überblenden" }, help: { en: "One song fades out while the next one begins.", de: "Ein Lied wird leiser, während das nächste anfängt." } },
  { key: "CROSSFADE_DURATION_MS", area: "music", type: "number", min: 100, max: 20000, standard: "2500", ...AT_START, name: { en: "Length of the crossfade in milliseconds", de: "Dauer der Überblendung in Millisekunden" }, help: { en: "2500 are two and a half seconds.", de: "2500 sind zweieinhalb Sekunden." } },
  { key: "CROSSFADE_STEPS", area: "music", type: "number", min: 1, max: 100, standard: "12", ...AT_START, name: { en: "Steps of the crossfade", de: "Stufen der Überblendung" }, help: { en: "More steps sound softer and need more requests.", de: "Mehr Stufen klingen weicher und brauchen mehr Anfragen." } },
  { key: "CROSSFADE_FLOOR_VOLUME", area: "music", type: "number", min: 0, max: 100, standard: "20", ...AT_START, name: { en: "Lowest volume of the crossfade", de: "Leiseste Stelle der Überblendung" }, help: { en: "In percent.", de: "In Prozent." } },
  { key: "SEARCH_BASE_RESULTS", area: "music", type: "number", min: 1, max: 50, standard: "5", ...AT_START, name: { en: "Search results as a rule", de: "Suchtreffer im Normalfall" }, help: { en: "How many songs a search brings.", de: "Wie viele Lieder eine Suche bringt." } },
  { key: "SEARCH_MIN_RESULTS", area: "music", type: "number", min: 1, max: 50, standard: "3", ...AT_START, name: { en: "Search results at least", de: "Suchtreffer mindestens" }, help: { en: "Counts when a lot is going on.", de: "Gilt, wenn viel los ist." } },
  { key: "SEARCH_MAX_RESULTS", area: "music", type: "number", min: 1, max: 50, standard: "10", ...AT_START, name: { en: "Search results at most", de: "Suchtreffer höchstens" }, help: { en: "Counts when little is going on.", de: "Gilt, wenn wenig los ist." } },
  { key: "SEARCH_HIGH_LATENCY_THRESHOLD_MS", area: "music", type: "number", min: 1, max: 60000, standard: "300", ...AT_START, name: { en: "Slow from how many milliseconds", de: "Langsam ab wie vielen Millisekunden" }, help: { en: "If Discord answers more slowly, the bot searches for less.", de: "Antwortet Discord langsamer, sucht der Bot weniger." } },
  { key: "CACHE_SEARCH_ENABLED", area: "music", type: "switch", standard: "true", ...AT_START, name: { en: "Remember searches", de: "Suchen merken" }, help: { en: "The same search is then answered at once.", de: "Dieselbe Suche ist dann sofort beantwortet." } },
  { key: "CACHE_SEARCH_TTL_SECONDS", area: "music", type: "number", min: 1, max: 86400, standard: "60", ...AT_START, name: { en: "Remember a search for how many seconds", de: "Eine Suche wie viele Sekunden merken" }, help: { en: "After that the bot asks again.", de: "Danach fragt der Bot neu." } },
  { key: "CACHE_SEARCH_MAX_ENTRIES", area: "music", type: "number", min: 1, max: 100000, standard: "200", ...AT_START, name: { en: "Remember how many searches", de: "Wie viele Suchen merken" }, help: { en: "If there are more, the oldest goes.", de: "Sind es mehr, fliegt die älteste raus." } },

  // ------------------------------------------------------------------ alerts
  { key: "TEAM_ALERT_WEBHOOK", area: "alerts", type: "text", secret: true, pattern: DISCORD_WEBHOOK, readBy: BOTH, name: { en: "Alarms to a Discord channel", de: "Alarme in einen Discord-Kanal" }, help: { en: "Webhook of a private channel. Channel settings, Integrations.", de: "Webhook eines privaten Kanals. Kanaleinstellungen, Integrationen." } },
  { key: "TEAM_ALERT_EMAIL", area: "alerts", type: "email", readBy: WEB, name: { en: "Alarms by mail to", de: "Alarme per Mail an" }, help: { en: "Works by itself or together with the channel. Changes on this page are reported there too.", de: "Geht allein oder zusammen mit dem Kanal. Auch Änderungen auf dieser Seite werden dort gemeldet." } },
  { key: "TEAM_ALERT_LANGUAGE", area: "alerts", type: "choice", options: ["de", "en"], standard: "de", readBy: BOTH, name: { en: "Language of the alarms", de: "Sprache der Alarme" }, help: { en: "German or English.", de: "Deutsch oder Englisch." } },
  { key: "SECURITY_ALERT_WEBHOOK_URL", area: "alerts", type: "url", secret: true, readBy: WEB, name: { en: "Report new sign-ins to", de: "Neue Anmeldungen melden an" }, help: { en: "Webhook that hears about each new sign-in.", de: "Webhook, der von jeder neuen Anmeldung erfährt." } },
  { key: "PUSH_VAPID_PUBLIC_KEY", area: "alerts", type: "text", pattern: /[\w-]{80,100}/, readBy: WEB, name: { en: "Public key for push messages", de: "Öffentlicher Schlüssel für Push-Nachrichten" }, help: { en: "Both keys come as a pair: npx web-push generate-vapid-keys. A new pair ends all registrations.", de: "Beide Schlüssel gehören zusammen: npx web-push generate-vapid-keys. Ein neues Paar beendet alle Anmeldungen." } },
  { key: "PUSH_VAPID_PRIVATE_KEY", area: "alerts", type: "text", secret: true, pattern: /[\w-]{40,50}/, readBy: WEB, name: { en: "Private key for push messages", de: "Privater Schlüssel für Push-Nachrichten" }, help: { en: "Belongs to the public key.", de: "Gehört zum öffentlichen Schlüssel." } },
  { key: "PUSH_VAPID_SUBJECT", area: "alerts", type: "text", pattern: /mailto:[^\s@]+@[^\s@]+|https:\/\/\S+/, readBy: WEB, name: { en: "Contact for push services", de: "Kontakt für Push-Dienste" }, help: { en: "mailto: with an address, or an https address.", de: "mailto: mit einer Adresse, oder eine https-Adresse." } },

  // ------------------------------------------------------------------ connections
  { key: "TWITCH_CLIENT_ID", area: "connections", type: "text", pattern: /\w+/, readBy: WEB, name: { en: "Client ID of Twitch", de: "Client-ID von Twitch" }, help: { en: "Empty hides Twitch.", de: "Leer blendet Twitch aus." } },
  { key: "TWITCH_CLIENT_SECRET", area: "connections", type: "text", secret: true, readBy: WEB, name: { en: "Client secret of Twitch", de: "Client-Secret von Twitch" }, help: { en: "Belongs to the client ID.", de: "Gehört zur Client-ID." } },
  { key: "LASTFM_API_KEY", area: "connections", type: "text", pattern: /\w+/, readBy: WEB, name: { en: "Key of Last.fm", de: "Schlüssel von Last.fm" }, help: { en: "Empty hides Last.fm.", de: "Leer blendet Last.fm aus." } },
  { key: "LASTFM_API_SECRET", area: "connections", type: "text", secret: true, readBy: WEB, name: { en: "Secret of Last.fm", de: "Secret von Last.fm" }, help: { en: "Belongs to the key.", de: "Gehört zum Schlüssel." } },

  // ------------------------------------------------------------------ Sentry and GitHub
  { key: "SENTRY_DSN", area: "tools", type: "url", secret: true, readBy: BOTH, restart: BOTH, name: { en: "Report errors to Sentry (DSN)", de: "Fehler an Sentry melden (DSN)" }, help: { en: "Address of the project from Sentry. Empty: nothing is sent.", de: "Adresse des Projekts aus Sentry. Leer: Es wird nichts geschickt." } },
  { key: "SENTRY_DSN_BOT", area: "tools", type: "url", secret: true, ...AT_START, name: { en: "Own DSN for the bot", de: "Eigene DSN für den Bot" }, help: { en: "Empty: the bot takes the one above.", de: "Leer: Der Bot nimmt die darüber." } },
  { key: "SENTRY_ENVIRONMENT", area: "tools", type: "text", pattern: /[\w.-]{1,64}/, standard: "production", readBy: BOTH, restart: BOTH, name: { en: "Name of this installation", de: "Name dieser Installation" }, help: { en: "Appears next to each error, for example production.", de: "Steht bei jedem Fehler dabei, zum Beispiel production." } },
  { key: "SENTRY_AUTH_TOKEN", area: "tools", type: "text", secret: true, goesTo: ["SENTRY_BASE_URL"], readBy: WEB, name: { en: "Token for reading errors", de: "Token zum Lesen der Fehler" }, help: { en: "Rights: event:write, org:read, member:read.", de: "Rechte: event:write, org:read, member:read." } },
  { key: "SENTRY_ORG", area: "tools", type: "text", pattern: /[\w-]+/, readBy: WEB, name: { en: "Organization in Sentry", de: "Organisation in Sentry" }, help: { en: "The short name from the address.", de: "Der Kurzname aus der Adresse." } },
  { key: "SENTRY_PROJECTS", area: "tools", type: "text", pattern: /[\w-]+(\s*,\s*[\w-]+)*/, readBy: WEB, name: { en: "Projects in Sentry", de: "Projekte in Sentry" }, help: { en: "Short names, first the website, then the bot, separated by commas.", de: "Kurznamen, erst die Website, dann der Bot, mit Komma getrennt." } },
  { key: "SENTRY_BASE_URL", area: "tools", type: "url", standard: "https://de.sentry.io", readBy: WEB, name: { en: "Address of Sentry", de: "Adresse von Sentry" }, help: { en: "https://de.sentry.io for the EU, https://us.sentry.io for the US.", de: "https://de.sentry.io für die EU, https://us.sentry.io für die USA." } },
  { key: "GITHUB_TEAM_TOKEN", area: "tools", type: "text", secret: true, readBy: WEB, name: { en: "GitHub token of the team", de: "GitHub-Token des Teams" }, help: { en: "For tasks and changes. Only for UplyTech/VectoBeat, rights are in docs/team.md.", de: "Für Aufgaben und Änderungen. Nur für UplyTech/VectoBeat, die Rechte stehen in docs/team.md." } },
  { key: "GITHUB_TOKEN", area: "tools", type: "text", secret: true, readBy: WEB, name: { en: "GitHub token for the changelog", de: "GitHub-Token für die Neuigkeiten" }, help: { en: "Works without, but then GitHub answers less often.", de: "Geht auch ohne, dann antwortet GitHub aber seltener." } },
  { key: "GITHUB_CHANGELOG_REPO", area: "tools", type: "text", pattern: /[\w.-]+\/[\w.-]+/, standard: "UplyTech/VectoBeat", readBy: WEB, name: { en: "Project for the changelog", de: "Projekt für die Neuigkeiten" }, help: { en: "Its releases appear under What's new.", de: "Seine Versionen erscheinen unter Neuigkeiten." } },

  // ------------------------------------------------------------------ UplyTech
  { key: "UPLYTECH_ENABLED", area: "uplytech", type: "switch", standard: "false", readBy: WEB, name: { en: "Connect with UplyTech", de: "Mit UplyTech verbinden" }, help: { en: "VectoBeat works without it, and its own data always come first.", de: "VectoBeat läuft auch ohne, und die eigenen Daten gehen immer vor." } },
  { key: "UPLYTECH_API_URL", area: "uplytech", type: "url", ownNetwork: true, readBy: WEB, name: { en: "Address of the UplyTech API", de: "Adresse der UplyTech API" }, help: { en: "Begins with https. Inside our own network http is fine.", de: "Beginnt mit https. Im eigenen Netz geht auch http." } },
  { key: "UPLYTECH_API_KEY", area: "uplytech", type: "text", secret: true, goesTo: ["UPLYTECH_API_URL"], readBy: WEB, name: { en: "Key of the UplyTech API", de: "Schlüssel der UplyTech API" }, help: { en: "Only for reading.", de: "Nur zum Lesen." } },
  { key: "UPLYTECH_PLANS", area: "uplytech", type: "choice", options: ["licenses", "entitlements", "off"], standard: "licenses", readBy: WEB, name: { en: "Plans from UplyTech", de: "Pläne von UplyTech" }, help: { en: "Where licences are read, or off.", de: "Wo Lizenzen gelesen werden, oder off für gar nicht." } },
  { key: "UPLYTECH_TIER_MAP", area: "uplytech", type: "text", pattern: /[\w-]+:\w+(\s*,\s*[\w-]+:\w+)*/, readBy: WEB, name: { en: "Other names of plans", de: "Andere Namen der Pläne" }, help: { en: "For example team:pro,basic:starter.", de: "Zum Beispiel team:pro,basic:starter." } },
  { key: "UPLYTECH_WEBHOOK_SECRET", area: "uplytech", type: "text", secret: true, pattern: /[^\s,]{16,}(\s*,\s*[^\s,]{16,})?/, readBy: WEB, name: { en: "Key for messages from UplyTech", de: "Schlüssel für Meldungen von UplyTech" }, help: { en: "At least 16 characters. Two with a comma while one is being replaced.", de: "Mindestens 16 Zeichen. Zwei mit Komma, solange einer ersetzt wird." } },
  { key: "UPLYTECH_ACCOUNT_LINK", area: "uplytech", type: "switch", standard: "false", readBy: WEB, name: { en: "Connect accounts", de: "Konten verbinden" }, help: { en: "People can connect their UplyTech account.", de: "Leute können ihr UplyTech-Konto verbinden." } },
  { key: "UPLYTECH_ACCOUNT_URL", area: "uplytech", type: "url", readBy: WEB, name: { en: "Page for a new UplyTech account", de: "Seite für ein neues UplyTech-Konto" }, help: { en: "For whoever has none yet.", de: "Für alle, die noch keins haben." } },
  { key: "UPLYTECH_EVENTS_PATH", area: "uplytech", type: "text", pattern: /\/(?!\/)[\w\-/.:]+/, readBy: WEB, name: { en: "Path for messages to UplyTech", de: "Pfad für Meldungen an UplyTech" }, help: { en: "Begins with a slash. Empty: nothing is sent.", de: "Beginnt mit einem Schrägstrich. Leer: Es wird nichts geschickt." } },
  { key: "UPLYTECH_COMPANY_DATA", area: "uplytech", type: "switch", standard: "false", readBy: WEB, name: { en: "Take over company data", de: "Unternehmensdaten übernehmen" }, help: { en: "Fills in what is still open in our legal notice.", de: "Ergänzt, was in unserem Impressum noch offen ist." } },
  { key: "UPLYTECH_SALES", area: "uplytech", type: "switch", standard: "false", readBy: WEB, name: { en: "UplyTech decides about sales", de: "UplyTech entscheidet über den Verkauf" }, help: { en: "Counts only as long as nothing is entered under Sell plans.", de: "Gilt nur, solange bei Pläne verkaufen nichts eingetragen ist." }, ask: { en: "UplyTech can then switch on the sale of plans without asking you again.", de: "UplyTech kann den Verkauf der Pläne dann einschalten, ohne dich noch einmal zu fragen." } },

  // ------------------------------------------------------------------ operation
  { key: "TEAM_MONTHLY_COSTS", area: "operation", type: "number", min: 0, max: 1000000, readBy: WEB, name: { en: "Costs per month in euros", de: "Kosten im Monat in Euro" }, help: { en: "Stands next to the income under Today.", de: "Steht unter Heute neben den Einnahmen." } },
  { key: "EXCHANGE_RATES_URL", area: "operation", type: "url", standard: "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", readBy: WEB, name: { en: "Source of the exchange rates", de: "Quelle der Wechselkurse" }, help: { en: "A file in the format of the European Central Bank.", de: "Eine Datei im Format der Europäischen Zentralbank." } },
  { key: "QUEUE_SYNC_ENABLED", area: "operation", type: "switch", standard: "false", ...AT_START, name: { en: "Show the queue on the website", de: "Warteschlange auf der Website zeigen" }, help: { en: "The bot tells the website what is playing.", de: "Der Bot sagt der Website, was gerade läuft." } },
  { key: "QUEUE_TELEMETRY_ENABLED", area: "operation", type: "switch", standard: "false", ...AT_START, name: { en: "Report events of the queue", de: "Ereignisse der Warteschlange melden" }, help: { en: "For statistics and the webhooks of servers.", de: "Für Statistiken und die Webhooks der Server." } },
  { key: "QUEUE_TELEMETRY_INCLUDE_GUILD", area: "operation", type: "switch", standard: "true", ...AT_START, name: { en: "Events with the server", de: "Ereignisse mit Server" }, help: { en: "Off, they arrive without saying which server they come from.", de: "Ist das aus, kommen sie ohne die Angabe an, von welchem Server sie sind." } },
  { key: "ANALYTICS_ENABLED", area: "operation", type: "switch", standard: "false", ...AT_START, name: { en: "Count commands", de: "Befehle zählen" }, help: { en: "Which commands are used how often, without names.", de: "Welche Befehle wie oft benutzt werden, ohne Namen." } },
  { key: "ANALYTICS_FLUSH_INTERVAL", area: "operation", type: "number", min: 1, max: 3600, standard: "30", ...AT_START, name: { en: "Save counts every how many seconds", de: "Zählung alle wie viele Sekunden sichern" }, help: { en: "Until then they are only in memory.", de: "Bis dahin steht sie nur im Arbeitsspeicher." } },
  { key: "ANALYTICS_BATCH_SIZE", area: "operation", type: "number", min: 1, max: 1000, standard: "50", ...AT_START, name: { en: "Counted commands per package", de: "Gezählte Befehle je Paket" }, help: { en: "How many are saved in one go.", de: "Wie viele auf einmal gesichert werden." } },
  { key: "METRICS_ENABLED", area: "operation", type: "switch", standard: "true", ...AT_START, name: { en: "Offer measurements for Prometheus", de: "Messwerte für Prometheus anbieten" }, help: { en: "For the dashboards in Grafana.", de: "Für die Übersichten in Grafana." } },
  { key: "METRICS_INTERVAL", area: "operation", type: "number", min: 1, max: 3600, standard: "15", ...AT_START, name: { en: "Measure every how many seconds", de: "Alle wie viele Sekunden messen" }, help: { en: "Shorter means more load.", de: "Kürzer heißt mehr Last." } },
  { key: "STATUS_API_CACHE_TTL", area: "operation", type: "number", min: 1, max: 300, standard: "5", ...AT_START, name: { en: "Keep the state of the bot for how many seconds", de: "Zustand des Bots wie viele Sekunden behalten" }, help: { en: "So long the bot gives the same answer.", de: "So lange gibt der Bot dieselbe Antwort." } },
  { key: "STATUS_API_PUSH_INTERVAL", area: "operation", type: "number", min: 5, max: 3600, standard: "30", ...AT_START, name: { en: "Bot reports every how many seconds", de: "Bot meldet sich alle wie viele Sekunden" }, help: { en: "Sends numbers of servers and listeners to the website.", de: "Schickt der Website die Zahl der Server und Zuhörer." } },
  { key: "SCALING_ENABLED", area: "operation", type: "switch", standard: "false", ...AT_START, name: { en: "Scale by itself", de: "Automatisch skalieren" }, help: { en: "Asks a service such as Nomad for more computers when a lot is going on.", de: "Fordert bei viel Betrieb über einen Dienst wie Nomad mehr Rechner an." } },
  { key: "SCALING_PROVIDER", area: "operation", type: "text", pattern: /[\w-]{1,40}/, standard: "nomad", ...AT_START, name: { en: "Service for scaling", de: "Dienst zum Skalieren" }, help: { en: "For example nomad.", de: "Zum Beispiel nomad." } },
  { key: "SCALING_ENDPOINT", area: "operation", type: "url", ownNetwork: true, ...AT_START, name: { en: "Address for scaling", de: "Adresse zum Skalieren" }, help: { en: "Where the bot sends its request.", de: "Wohin der Bot seine Anfrage schickt." } },
  { key: "SCALING_AUTH_TOKEN", area: "operation", type: "text", secret: true, goesTo: ["SCALING_ENDPOINT"], ...AT_START, name: { en: "Token for scaling", de: "Token zum Skalieren" }, help: { en: "Belongs to the address.", de: "Gehört zur Adresse." } },
  { key: "SCALING_INTERVAL_SECONDS", area: "operation", type: "number", min: 10, max: 86400, standard: "60", ...AT_START, name: { en: "Look at the load every how many seconds", de: "Alle wie viele Sekunden auf die Last sehen" }, help: { en: "Only with scaling switched on.", de: "Nur, wenn Skalieren an ist." } },
  { key: "SCALING_COOLDOWN_SECONDS", area: "operation", type: "number", min: 0, max: 86400, standard: "300", ...AT_START, name: { en: "Pause after scaling in seconds", de: "Pause nach dem Skalieren in Sekunden" }, help: { en: "So that it does not go up and down all the time.", de: "Damit es nicht dauernd hin und her geht." } },
  { key: "SCALING_TARGETS", area: "operation", type: "text", pattern: /\d+\s*,\s*\d+/, ...AT_START, name: { en: "Goal: servers and players", de: "Ziel: Server und Player" }, help: { en: "Servers per shard and players per music server, for example 1200,150.", de: "Server je Shard und Player je Musikserver, zum Beispiel 1200,150." } },
  { key: "CHAOS_ENABLED", area: "operation", type: "switch", standard: "false", ...AT_START, name: { en: "Practise outages", de: "Ausfälle üben" }, help: { en: "Causes small faults on purpose, to see whether the bot recovers.", de: "Löst absichtlich kleine Störungen aus, um zu sehen, ob sich der Bot erholt." }, ask: { en: "The bot then cuts off music on purpose, also on servers of other people.", de: "Der Bot unterbricht dann absichtlich die Musik, auch auf fremden Servern." } },
  { key: "CHAOS_INTERVAL_MINUTES", area: "operation", type: "number", min: 1, max: 100000, standard: "360", ...AT_START, name: { en: "Practise every how many minutes", de: "Alle wie viele Minuten üben" }, help: { en: "Only with practising switched on.", de: "Nur, wenn Üben an ist." } },
  { key: "CHAOS_SCENARIOS", area: "operation", type: "text", pattern: /\w+(\s*,\s*\w+)*/, standard: "disconnect_voice,disconnect_node,inject_error", ...AT_START, name: { en: "Which faults", de: "Welche Störungen" }, help: { en: "disconnect_voice, disconnect_node and inject_error, separated by commas.", de: "disconnect_voice, disconnect_node und inject_error, mit Kommas getrennt." } },
  { key: "CHAOS_GUILD_ALLOWLIST", area: "operation", type: "text", pattern: /\d{15,21}(\s*,\s*\d{15,21})*/, ...AT_START, name: { en: "Practise only on these servers", de: "Nur auf diesen Servern üben" }, help: { en: "IDs separated by commas. Empty: on all of them.", de: "IDs mit Kommas getrennt. Leer: auf allen." } },
]

export const AREA_WORDS: Record<SettingArea, Words> = {
  mail: { en: "Mail", de: "E-Mail" },
  payments: { en: "Payments", de: "Bezahlen" },
  discord: { en: "Discord", de: "Discord" },
  community: { en: "Community", de: "Community" },
  music: { en: "Music", de: "Musik" },
  alerts: { en: "Messages", de: "Meldungen" },
  connections: { en: "Connections", de: "Verbindungen" },
  tools: { en: "Sentry and GitHub", de: "Sentry und GitHub" },
  uplytech: { en: "UplyTech", de: "UplyTech" },
  operation: { en: "Operation", de: "Betrieb" },
}

// ------------------------------------------------------------------ what stays in the .env
export const FIXED_REASONS = {
  storage: { en: "Without it VectoBeat does not get to the database or to Redis, and the settings are kept there.", de: "Ohne diesen Wert kommt VectoBeat nicht an die Datenbank oder an Redis, und dort liegen die Einstellungen." },
  key: { en: "Stored data depend on it. With a new value they can no longer be read or compared.", de: "Daran hängen gespeicherte Daten. Mit einem neuen Wert lassen sie sich nicht mehr lesen oder vergleichen." },
  service: { en: "Bot and website recognise each other by it, also when the bot fetches these settings.", de: "Daran erkennen sich Bot und Website, auch wenn der Bot diese Einstellungen holt." },
  host: { en: "Address or port in our own network. A mistake would separate bot and website.", de: "Adresse oder Port im eigenen Netz. Ein Fehler würde Bot und Website trennen." },
  shell: { en: "These are commands that run on the server itself.", de: "Das sind Befehle, die auf dem Server selbst laufen." },
  access: { en: "Somebody could use it to get in from outside or to lock everybody out.", de: "Damit könnte sich jemand von außen Zugriff verschaffen oder alle aussperren." },
  login: { en: "With a wrong value nobody could sign in any more, not even here.", de: "Mit einem falschen Wert könnte sich niemand mehr anmelden, auch hier nicht." },
  build: { en: "Becomes a fixed part of the website when it is built.", de: "Wird beim Bauen der Website fest eingetragen." },
  machine: { en: "Counts only for this one server or process.", de: "Gilt nur für diesen einen Server oder Prozess." },
  script: { en: "Is read only by a script of its own, not by website or bot.", de: "Wird nur von einem eigenen Skript gelesen, nicht von Website oder Bot." },
} satisfies Record<string, Words>
export type FixedReason = keyof typeof FIXED_REASONS
export type Fixed = { key: string; reason: FixedReason }

const FIXED_KEYS: Record<FixedReason, string[]> = {
  storage: ["DATABASE_URL", "REDIS_HOST", "REDIS_PORT", "REDIS_USERNAME", "REDIS_PASSWORD", "REDIS_DB", "REDIS_URL", "REDIS_CA_PATH", "CACHE_URL", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_WS_URL"],
  key: ["DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY", "NEXTAUTH_SECRET", "AUTH_SECRET", "SECRET_KEY", "PAGEVIEW_IP_HMAC_SECRET", "SHARE_PICTURE_SECRET", "ANALYTICS_HASH_SALT"],
  service: [
    "CONTROL_PANEL_API_KEY", "CONTROL_PANEL_API_ENABLED", "CONTROL_PANEL_API_TIMEOUT", "CONTROL_PANEL_API_CACHE_TTL", "SERVER_SETTINGS_API_KEY", "SERVER_SETTINGS_BOT_ACTOR_ID", "STATUS_API_KEY", "BOT_STATUS_API_KEY",
    "STATUS_API_PUSH_SECRET", "STATUS_API_EVENT_SECRET", "STATUS_API_USAGE_SECRET", "STATUS_API_PUSH_TOKEN", "STATUS_API_EVENT_TOKEN", "STATUS_API_USAGE_TOKEN", "QUEUE_SYNC_API_KEY", "QUEUE_TELEMETRY_API_KEY", "TELEMETRY_API_KEY",
    "TELEMETRY_INGEST_TOKEN", "LOG_INGEST_TOKEN", "ANALYTICS_API_KEY", "ALERTS_API_KEY", "SUCCESS_POD_API_SECRET", "AUTOMATION_LOG_SECRET", "SCALE_CONTACT_API_SECRET", "CONCIERGE_API_SECRET", "ENTITLEMENT_AUDIT_SECRET",
  ],
  host: [
    "PORT", "BOT_API_BASE_URL", "BOT_STATUS_API_URL", "BOT_STATUS_API_FALLBACK_URLS", "SERVER_SETTINGS_API_URL", "STATUS_API_URL", "STATUS_API_ENABLED", "STATUS_API_HOST", "STATUS_API_PORT", "STATUS_API_PUSH_URL", "STATUS_API_EVENT_URL",
    "STATUS_API_USAGE_URL", "CONTROL_PANEL_API_BASE_URL", "TELEMETRY_API_URL", "TELEMETRY_INGEST_URL", "QUEUE_SYNC_ENDPOINT", "QUEUE_TELEMETRY_ENDPOINT", "METRICS_HOST", "METRICS_PORT", "BRANDING_CNAME_TARGET",
    // The bot sends its service keys there.
    "ANALYTICS_ENDPOINT", "ALERTS_MODERATOR_ENDPOINT", "ALERTS_INCIDENT_ENDPOINT", "ALERTS_PRIORITY_ENDPOINT", "ALERTS_COMPLIANCE_ENDPOINT",
  ],
  shell: ["STATUS_CONTROL_START_CMD", "STATUS_CONTROL_STOP_CMD", "STATUS_CONTROL_RELOAD_CMD", "STATUS_CONTROL_RELOAD_COMMANDS_CMD", "STATUS_CONTROL_RESTART_FRONTEND_CMD"],
  access: [
    "SKIP_API_AUTH", "DISABLE_API_AUTH", "ALLOW_UNAUTHENTICATED", "STATUS_API_ALLOW_UNAUTHENTICATED", "STATUS_API_ALLOW_OPEN", "TRUST_CLOUDFLARE", "TRUSTED_PROXY_HOPS", "RATE_LIMIT_IP_HEADER", "SOCKET_ALLOWED_ORIGINS", "ALLOWED_REDIRECT_ORIGINS",
    "MAINTENANCE_MODE", "UPLYTECH_CENTRAL_ACCESS", "UPLYTECH_JWKS_URL", "UPLYTECH_ASSERTION_ISSUER", "UPLYTECH_ASSERTION_AUDIENCE", "SUCCESS_POD_STAFF_IDS", "CONCIERGE_STAFF_IDS", "COMPLIANCE_EXPORT_ADMIN_IDS", "ANALYTICS_EXPORT_PATH", "BLOG_UPLOAD_DIR", "ANALYTICS_STORAGE_PATH",
    "GITHUB_API_URL",
  ],
  login: ["DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET"],
  build: [
    "NODE_ENV", "NEXT_TELEMETRY_DISABLED", "CSP_IMG_SOURCES", "NEXT_PUBLIC_URL", "NEXT_PUBLIC_DISCORD_CLIENT_ID", "NEXT_PUBLIC_DISCORD_SERVER_ID", "NEXT_PUBLIC_INVITE_TO_WELCOME", "NEXT_PUBLIC_PLAN_CAPABILITIES",
    "NEXT_PUBLIC_PRICING_CURRENCY", "NEXT_PUBLIC_BRANDING_CNAME_TARGET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "NEXT_PUBLIC_ALLOWED_REDIRECT_ORIGINS", "NEXT_PUBLIC_APP_VERSION",
  ],
  machine: ["RETENTION_JOBS_DISABLED", "SKIP_REMOTE_METRICS", "SKIP_BOT_STATUS", "ALLOW_LOCAL_STATUS_FALLBACKS", "CONFIG_PATH", "PLAN_CAPABILITIES_PATH", "VERCEL", "VERCEL_URL", "VERCEL_REGION", "FLY_REGION", "AWS_REGION"],
  script: [
    "QUEUE_REDIS_URL", "QUEUE_NAMESPACE", "QUEUE_MAX_ATTEMPTS", "QUEUE_DLQ_WEBHOOK", "QUEUE_CONCURRENCY_ANALYTICS", "QUEUE_CONCURRENCY_EMBED", "LAVALINK_HEALTH_WEBHOOK", "LAVALINK_HEALTH_TIMEOUT", "LAVALINK_HEALTH_TTL", "LAVALINK_HEALTH_SUMMARY_LOG",
    "COMPLIANCE_DELIVERY_MODE", "COMPLIANCE_EXPORT_TYPES", "COMPLIANCE_EXPORT_FORMAT", "COMPLIANCE_EXPORT_BASE_URL", "COMPLIANCE_EXPORT_BEARER", "COMPLIANCE_EXPORT_GUILD_ID", "COMPLIANCE_EXPORT_DISCORD_ID", "COMPLIANCE_EXPORT_OUTPUT",
    "COMPLIANCE_ENCRYPTION_KEY", "COMPLIANCE_S3_BUCKET", "COMPLIANCE_S3_REGION", "COMPLIANCE_S3_PREFIX", "AWS_DEFAULT_REGION", "COMPLIANCE_SFTP_HOST", "COMPLIANCE_SFTP_USER", "COMPLIANCE_SFTP_PORT", "COMPLIANCE_SFTP_IDENTITY_FILE", "COMPLIANCE_SFTP_PATH",
    "COMPLIANCE_EXIT_ON_FAILURE",
  ],
}
export const FIXED: Fixed[] = (Object.keys(FIXED_KEYS) as FixedReason[]).flatMap((reason) => FIXED_KEYS[reason].map((key) => ({ key, reason })))

// ------------------------------------------------------------------ looking up and checking
const BY_KEY = new Map(SETTINGS.map((entry) => [entry.key, entry]))
export const settingOf = (key: unknown): Setting | null => (typeof key === "string" ? BY_KEY.get(key) ?? null : null)
export const BOT_KEYS = SETTINGS.filter((entry) => entry.readBy.includes("bot")).map((entry) => entry.key)

export const LONGEST_VALUE = 8000
const INTENTS = ["BOT_MESSAGE_CONTENT", "BOT_INTENTS_MEMBERS", "BOT_PRESENCES"]
/** A value from the .env the way the code has read it so far. "yes" has never switched on payments. */
export const fromEnv = (entry: Setting, raw: string) => {
  const value = raw.trim()
  if (entry.type !== "switch") return value
  const words = INTENTS.includes(entry.key) ? ["true", "1", "yes", "on"] : ["true", "1"]
  return String(words.includes(value.toLowerCase()))
}

const isAddress = (entry: Setting, value: string) => {
  try {
    const url = new URL(value)
    // The key of a Sentry DSN stands where a user name would be.
    const isDsn = entry.key.startsWith("SENTRY_DSN")
    if (url.password || (url.username && !isDsn) || url.hash) return false
    return url.protocol === "https:" || (url.protocol === "http:" && Boolean(entry.ownNetwork) && !url.hostname.includes("."))
  } catch {
    return false
  }
}

const isNodeList = (value: string) => {
  try {
    const list: unknown = JSON.parse(value)
    return Array.isArray(list) && list.length > 0 && list.every((node) => node && typeof node === "object" && typeof node.host === "string" && node.host && typeof node.password === "string" && node.password && (node.port === undefined || Number.isInteger(Number(node.port))))
  } catch {
    return false
  }
}

export type Problem = "too_long" | "characters" | "number" | "url" | "email" | "choice" | "date" | "json" | "form"
/** What is wrong with a value, or null. Also runs in the browser, before anything is sent. */
export const problemOf = (entry: Setting, value: string): Problem | null => {
  if (value.length > (entry.type === "text" && entry.max ? entry.max : LONGEST_VALUE)) return "too_long"
  // A line break would become a second variable for the bot and a second header in a mail.
  if (/[\u0000-\u0008\u000b-\u001f\u007f]/.test(entry.type === "json" ? value.replaceAll("\r", "") : value) || (entry.type !== "json" && /[\n\t]/.test(value))) return "characters"
  switch (entry.type) {
    case "switch":
      return value === "true" || value === "false" ? null : "choice"
    case "choice":
      return entry.options?.includes(value) ? null : "choice"
    case "number": {
      const number = Number(value)
      return /^\d+(\.\d+)?$/.test(value) && number >= (entry.min ?? 0) && number <= (entry.max ?? Infinity) && (Number.isInteger(number) || ["CROSSFADE_FLOOR_VOLUME", "TEAM_MONTHLY_COSTS"].includes(entry.key)) ? null : "number"
    }
    case "url":
      return isAddress(entry, value) ? null : "url"
    case "email":
      return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) && value.length <= 254 ? null : "email"
    case "date":
      return /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(new Date(value).getTime()) ? null : "date"
    case "json":
      return isNodeList(value) ? null : "json"
    default:
      return !entry.pattern || new RegExp(`^(?:${entry.pattern.source})$`, entry.pattern.flags).test(value) ? null : "form"
  }
}

/** The end of a secret, to tell two apart. Short ones show less, a list of servers shows nothing. */
export const tailOf = (entry: Setting, value: string) => (entry.type === "json" || value.length < 12 ? "" : value.slice(value.length < 20 ? -2 : -4))

const addressNow = (values: Record<string, string>, key: string) => values[key] || BY_KEY.get(key)?.standard || ""
/** Secrets whose address changes without the secret being entered again. Otherwise a new address could collect the old password. */
export const secretsToRenew = (now: Record<string, string>, next: Record<string, string>, entered: ReadonlySet<string>) =>
  SETTINGS.filter((entry) => entry.goesTo && now[entry.key] && next[entry.key] && !entered.has(entry.key) && entry.goesTo.some((address) => addressNow(now, address) !== addressNow(next, address))).map((entry) => entry.key)
