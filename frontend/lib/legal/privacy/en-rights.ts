/** Device, recipients and rights. */
import { HOSTER } from "../company"
import { p, table, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const EN_RIGHTS: LegalSection[] = [
      {
        id: "geraet",
        title: "12. Storage on your device",
        blocks: [
          table(
            ["Name", "Type", "Purpose", "Duration"],
            [
              ["discord_token, discord_user_id, discord_id, discordId", "Cookie and local storage", "Sign-in and session", "7 days or until sign-out"],
              ["Sign-in check values (OAuth)", "Cookie", "Protecting the sign-in", "5 minutes"],
              ["vectobeat_cookie_consent", "Local storage", "Your choice in the banner", "30 days"],
              ["preferred_language", "Cookie and local storage", "Language you chose; after a link that names a language, the language of that link", "1 year or until you change it; from a link only until you close the browser"],
              ["country", "Cookie", "Country you chose for currency, dates and numbers", "1 year"],
              ["panel_sidebar_collapsed, panel_menu_…, panel_sound_seen_…, panel_first_song_…, panel_tour_2027, panel_blog_seen", "Local storage", "Your arrangement of the Control Panel and hints you have already seen", "until you clear the storage"],
              ["vectobeat_less_motion", "Local storage", "Your choice of less motion", "until you undo the choice"],
              ["vectobeat_welcome_…", "Local storage", "Answers from the setup in case you stop half-way", "until the setup is finished"],
              ["profile_question", "Local and session storage", "That you have answered or closed the question about your profile", "until you clear the storage or close the tab"],
              ["vb_connect", "Cookie", "Protection while connecting Last.fm or Twitch", "10 minutes"],
              ["vectobeat-offline-1, service worker and push registration", "Browser cache", "Messages and a page for moments without internet, only if you switch messages on", "until you switch the messages off or clear the storage"],
              ["panel_state_…, team_invite_…, vectobeat-playlist-code", "Session storage", "Last state of the player, an accepted invitation and a shared playlist", "until you close the tab"],
            ],
          ),
          p(
            "All entries are strictly necessary for the service you asked for and need no consent (Section 25(2) no. 2 TDDDG). We set no other cookies or advertising identifiers.",
          ),
        ],
      },
      {
        id: "discord-anzeige",
        title: "13. Discord display on the home page",
        blocks: [p("The home page shows how many members of our Discord server are online. Our server fetches these numbers from Discord and caches them briefly. Your browser does not connect to Discord for this.")],
      },
      {
        id: "github",
        title: "14. Contributions on GitHub",
        blocks: [
          p(
            "The VectoBeat source code is on GitHub. If you open an issue or post there, you use GitHub (GitHub, Inc., USA) under its terms; your post and GitHub name are public there. We read and answer posts (Art. 6(1)(f) GDPR, interest in improving the service).",
          ),
        ],
      },
      {
        id: "empfaenger",
        title: "15. Recipients",
        blocks: [
          ul(
            `${HOSTER.name}, ${HOSTER.address}, Germany (hosting, processor);`,
            "Discord Inc., USA: sign-in, bot operation, avatars;",
            "Stripe Payments Europe, Ltd., Ireland, and Stripe, Inc. and Stripe, LLC, USA: payments;",
            "Cloudflare, Inc., USA: domains and proxy for the panel and www.uplytech.de, processor (see section 3);",
            "CrowdSec SAS, France: protection against attacks (see section 3);",
            "Let's Encrypt (Internet Security Research Group, USA): certificates, without data about you;",
            "GitHub, Inc., USA: only if you post there yourself;",
            "Functional Software, Inc. (Sentry), USA, processor, only if we have switched on error reports: technical error messages of website and bot with the place in the code. We remove IP addresses, email addresses, Discord IDs, cookies and form contents on our server beforehand (Art. 6(1)(f) GDPR, interest in running without errors);",
            "music sources (including YouTube), LRCLIB and Radio Browser: only search terms, links, title and artist, without your identifier;",
            "Last.fm (CBS Interactive Inc., USA), ListenBrainz (MetaBrainz Foundation, USA) and Twitch (Twitch Interactive, Inc., USA): only if you or the server owner make the connection (see section 6);",
            "Google, Mozilla, Apple or Microsoft, depending on your browser: delivery of encrypted messages, only if you switch them on (see section 10);",
            "authorities, where we are legally obliged.",
          ),
        ],
      },
      {
        id: "drittlaender",
        title: "16. Transfers to third countries",
        blocks: [
          p(
            "Discord, Stripe, Cloudflare and GitHub are based in the USA. For the USA the European Commission's adequacy decision on the EU-US Data Privacy Framework applies (Art. 45 GDPR). We base transfers on it: Discord, Inc., Stripe, LLC, Cloudflare, Inc. and GitHub, Inc. are certified there (list at dataprivacyframework.gov, checked on 19 November 2026). Should a certification lapse, the European Commission's standard contractual clauses apply (Art. 46(2)(c) GDPR), which these providers have included in their data processing or data transfer terms. Last.fm, ListenBrainz, Twitch and the message services of the browsers are based in the USA as well. We only transfer something to them if you switch on the connection or the messages yourself (Art. 49(1)(a) GDPR).",
          ),
        ],
      },
      {
        id: "rechte",
        title: "17. Your rights",
        blocks: [
          p(
            "You have the right of access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and to withdraw consent with effect for the future (Art. 7(3)).",
          ),
          p(
            `In your account under "Privacy" you can download your data as a PDF and in machine-readable form as JSON (Art. 20 GDPR). We log every export with your Discord ID and the time and delete that entry after 30 days. You can also delete your account there yourself. This deletes your profile, settings, sessions, sign-in events, linked accounts, blog comments, forum posts and newsletter sign-ups under your contact or Discord email address. A sign-up with another address ends through the unsubscribe link in every issue. We also delete achievements, points, votes, friendships, your review and the design of your profile. Forum threads you started that others replied to, and ideas that others voted for, stay without your name. Only contract data and invoices (section 7, statutory retention and limitation periods), support requests (section 8) and moderation data (section 9) are kept until their periods end. If a paid plan is still running, please cancel it first. Send all other requests to ${privacyMail}. To avoid giving data to the wrong person, we ask for your Discord ID and reply via Discord or the stored email address. We answer within one month.`,
          ),
          p(
            "**Right to object (Art. 21 GDPR): where we process data on the basis of legitimate interests (Art. 6(1)(f) GDPR), you may object at any time on grounds relating to your particular situation. We will then stop processing the data unless we demonstrate compelling legitimate grounds or the processing serves the establishment, exercise or defence of legal claims. You may object to processing for direct marketing at any time without giving reasons.**",
          ),
        ],
      },
      {
        id: "beschwerde",
        title: "18. Right to lodge a complaint",
        blocks: [
          p(
            "You can lodge a complaint with a data protection supervisory authority, for example where you live or with the authority responsible for us: Unabhängiges Landeszentrum für Datenschutz Schleswig-Holstein (ULD), Holstenstraße 98, 24103 Kiel, Germany, [www.datenschutzzentrum.de](https://www.datenschutzzentrum.de)",
          ),
        ],
      },
      {
        id: "alter",
        title: "19. Minimum age",
        blocks: [p("You can use the free plan from the age of 16 and paid plans from the age of 18. You can give consent yourself, for example for audience measurement or the newsletter, from the age of 16.")],
      },
      {
        id: "automatisiert",
        title: "20. Automated decisions",
        blocks: [p("We make no decisions based solely on automated processing that legally or similarly significantly affect you (Art. 22 GDPR). Abuse protection limits requests for short periods at most.")],
      },
      {
        id: "aenderungen",
        title: "21. Changes",
        blocks: [p("We update this policy when our processing or the law changes. The version published here applies.")],
      },
]
