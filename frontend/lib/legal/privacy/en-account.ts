/** Hosting, account and bot. */
import { HOSTER, providerLine } from "../company"
import { p, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const EN_ACCOUNT: LegalSection[] = [
      {
        id: "verantwortlicher",
        title: "1. Controller",
        blocks: [
          p(`${providerLine("en")}`),
          p(`Email for privacy requests: ${privacyMail}`),
          p("We have not appointed a data protection officer because there is no legal obligation to do so."),
        ],
      },
      {
        id: "ueberblick",
        title: "2. Overview",
        blocks: [
          p(
            "We process the data we need for the website, panel, bot, billing and support. We do not sell data and do not show third-party ads. Audience measurement runs only with your consent and on our own server.",
          ),
        ],
      },
      {
        id: "hosting",
        title: "3. Hosting and server logs",
        blocks: [
          p(
            `Website, panel, database, bot and audio server run on a rented server from ${HOSTER.name}, ${HOSTER.address}, Germany, in Germany or the EU. 24fire processes the data on our behalf as a processor (Art. 28 GDPR).`,
          ),
          p(
            "When you open any page, the server processes technically necessary data: IP address, date and time, requested address, status code, amount of data transferred, referrer and browser identifier.",
          ),
          ul(
            "Purpose: delivering the pages, security, fending off attacks, troubleshooting.",
            "Legal basis: Art. 6(1)(f) GDPR (legitimate interest in secure operation).",
            "Retention: access logs of the web server (Traefik) with IP address 7 days. System logs of the server (journald) 30 days. Bot operating logs 14 days. Docker limits the console output of the panel and bot containers by size, not by time: at most three files of 10 MB per service, after which the oldest is overwritten.",
          ),
          p(
            "To protect against attacks, CrowdSec checks suspicious requests by IP address and blocks known attackers. When CrowdSec detects an attack, it reports a signal with the IP address, time and type of attack to CrowdSec SAS, France, and receives the shared block list of the CrowdSec community from there. Legal basis: Art. 6(1)(f) GDPR (protecting the server and its users).",
          ),
          p(
            "Our domains are managed by Cloudflare, Inc., USA. For vectobeat.uplytech.de and www.uplytech.de Cloudflare proxies the traffic (protection against overload attacks, faster delivery). In doing so Cloudflare processes your IP address and the request data on our behalf as a processor under Cloudflare's Data Processing Addendum (Art. 28 GDPR). For the transfer to the USA see section 16.",
          ),
          p("We obtain TLS certificates from Let's Encrypt (Internet Security Research Group, USA). No data about you is transferred for this."),
        ],
      },
      {
        id: "konto",
        title: "4. Sign-in with Discord and user account",
        blocks: [
          p(
            "You sign in to the panel with Discord (OAuth2). Discord sends us your Discord ID, user and display name, avatar, email address and the list of your servers with your permissions there. While you are signed in and use the panel, we ask for this list again every five minutes, so that rights that were taken away stop counting at once. We never learn your Discord password.",
          ),
          p(
            "In the account we also store what you enter or set yourself, for example name, address, phone number, language, notifications, privacy settings, linked accounts and bot settings.",
          ),
          ul(
            "Purpose: providing the account and panel.",
            "Legal basis: Art. 6(1)(b) GDPR (contract).",
            "Source: Discord Inc. and your own entries.",
            "Retention: until the account is deleted.",
            "Without a Discord sign-in you cannot use the panel. The bot also works without a panel account.",
          ),
          p(
            "Shared administration with the other services of UplyTech, only if we have switched it on: our team can then view plans, server settings, tickets, accounts and invoices of VectoBeat in the administration of UplyTech (api.uplytech.de, also run by us) and, except for accounts and invoices, also change them. We log each of these accesses with the identifier of the person for 12 months. In return, VectoBeat reports there when the plan of a server changes (server ID, plan, state and end), a ticket comes in (number, origin and urgency, no name and no text) or a disruption begins or ends. Legal basis: Art. 6(1)(f) GDPR, our interest is to manage all services in one place. We delete these reports there after 90 days, undelivered ones on our side after 7 days.",
          ),
          p(
            "You connect to your UplyTech account only if you choose so yourself in the account (Art. 6(1)(a) GDPR). For this we ask UplyTech with your Discord ID for the matching account and store its identifier and name until you disconnect it or delete your account.",
          ),
          p("After sign-in your browser loads your own avatar directly from Discord (cdn.discordapp.com). Discord receives your IP address in the process."),
          p("On public profile pages your browser loads the avatar from our server. Our server fetches it from Discord and keeps it in memory for up to 6 hours. Visitors of public profiles have no connection to Discord; Discord only sees our server's IP address."),
        ],
      },
      {
        id: "sicherheit-konto",
        title: "5. Account security",
        blocks: [
          ul(
            "Sign-ins and sessions: for every sign-in we store a hash of the session key, the time, a shortened IP address (for IPv4 the last number is 0, for IPv6 only the first 48 bits remain), browser identifier, approximate location and the time of last use. In your account you can see your sessions and revoke one or all of them.",
            "Sign-in history: after every completed sign-in (with two-factor sign-in only after the correct code) we store your Discord ID, the time, a shortened IP address (for IPv4 the last number is 0, for IPv6 only the first 48 bits remain), the country and city that Cloudflare derives from the IP address and passes on (see section 3), and browser and operating system without exact version numbers. You can see your own history in your account under \"Security\" and in your data export. Apart from you, only UplyTech staff can see it, for example when you report access by someone else; we log each such access (who, when, which account). Server admins see only their own sign-ins in a server's security log, never those of other people.",
            "Warning emails: if sign-in alerts are on (default), we write to you when wrong two-factor codes were entered several times, when two-factor sign-in was locked for that reason and when our team unlocked it again.",
            "Two-factor sign-in: we store the secret key encrypted and backup codes only as a non-reversible hash. Your browser generates the setup QR code itself; it is not sent to any third party.",
            "Log of staff actions: if our team acts on your account, for example to unlock a locked two-factor sign-in or to view your sign-in history, we store who did it, when and for which account.",
            "API key log: when an API key of a server is created, changed or revoked, we store this with the Discord ID and name of the person acting. When an API key is used, we store only the time and the name of the key, no IP address. Everyone with panel access to the server can see this log. Retention: 12 months.",
          ),
          ul(
            "Legal basis: Art. 6(1)(f) GDPR (protecting your account against unauthorised access, traceability of interventions) and Art. 32 GDPR.",
            "Retention: session data 90 days after the session ends (sign-out, revocation or expiry 7 days after the sign-in); sign-in history 90 days after the sign-in. Log of staff actions 90 days.",
          ),
        ],
      },
      {
        id: "bot",
        title: "6. The bot in Discord servers",
        blocks: [
          p("When a server owner invites VectoBeat, the bot processes data of the members who use it, even without a panel account:"),
          ul(
            "Discord IDs of the server, channels and users, roles and permissions, as far as needed for commands and DJ permissions;",
            "commands and their content, for example search terms, plus queues and playback state;",
            "saved playlists and server settings, including the chosen music channel, and the ID of the message that shows the current track;",
            "the history of the last 500 songs of a server. Your Discord ID stands there for 24 hours with the songs you have added, after that only if you have agreed to statistics about you;",
            "your favourite songs, if you save any (500 at most), with your Discord ID;",
            "your greeting song, if you choose one with /greeting set, and your consent that the bot may react when you start a game, both with your Discord ID;",
            "error and operating logs.",
          ),
          p(
            "Our audio server (Lavalink) passes search terms and track links to the music source to find the track. The source only sees our server's IP address. We look up lyrics with title and artist at LRCLIB (lrclib.net). If you search for a radio station with /radio, your search text goes to Radio Browser (radio-browser.info), an open directory of stations. If a server switches on streamer mode, the bot asks YouTube with the link of the video which channel it comes from. They only see the IP address of our server, not your identifier. Song covers in the Control Panel are fetched by our server as well, your browser has no connection to the music services. For recommendations we store which tracks were played after each other, with the server ID and without reference to individual people.",
          ),
          ul(
            "Purpose: music playback and bot features.",
            "Legal basis: Art. 6(1)(b) GDPR towards users with a contract; Art. 6(1)(f) GDPR towards other server members (providing the service the server asked for).",
            "Retention: queues until they expire automatically; playlists and server settings until the server owner deletes them or asks for deletion; the ID of the player message until the bot replaces or removes it; favourite songs until you delete them (/favorites clear or /privacy stats delete) or delete your account; recommendation log 90 days; bot logs 14 days.",
          ),
          p(
            "Games: if this feature is switched on, Discord sends the bot the activity status of members. The bot drops it at once unless you have agreed with /privacy games or in your account (Art. 6(1)(a) GDPR). It then keeps the name of the game in working memory only while you play. Only your consent is stored, until you withdraw it in the same places. You delete the greeting song with /greeting remove. /privacy stats delete and deleting the account remove both as well.",
          ),
          p("If the bot plays in several voice channels at once, further bots of ours help (VectoBeat 2, 3 …). They process the same data for the same purpose but read no messages."),
          p(
            "Connections to other services only exist if you make them yourself (Art. 6(1)(a) GDPR). If you connect Last.fm or ListenBrainz in your account, we send title, artist, length and time of the songs there that you have heard with the bot for at least half their length or four minutes. For this the bot checks whether you are in the voice channel. If a server owner connects Twitch, VectoBeat writes title and artist of new songs in their Twitch chat. If they create an overlay for streams, a secret address shows the current song, without names of members. We store the access key in encrypted form, the account name at the service, your Discord ID and the times of connection and last use. You can disconnect at any time in your account or in the Control Panel; the key is then deleted at once, and also together with the account.",
          ),
          p("We are the controller for this processing."),
        ],
      },
]
