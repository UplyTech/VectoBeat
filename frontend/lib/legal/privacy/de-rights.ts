/** Device, recipients and rights. */
import { HOSTER } from "../company"
import { p, table, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const DE_RIGHTS: LegalSection[] = [
      {
        id: "geraet",
        title: "12. Speicherung auf Ihrem Gerät",
        blocks: [
          table(
            ["Name", "Art", "Zweck", "Dauer"],
            [
              ["discord_token, discord_user_id, discord_id, discordId", "Cookie und lokaler Speicher", "Anmeldung und Sitzung", "7 Tage bzw. bis zur Abmeldung"],
              ["Anmelde-Prüfwerte (OAuth)", "Cookie", "Schutz des Anmeldevorgangs", "5 Minuten"],
              ["vectobeat_cookie_consent", "lokaler Speicher", "Ihre Entscheidung im Banner", "30 Tage"],
              ["preferred_language", "Cookie und lokaler Speicher", "von Ihnen gewählte Sprache; bei einem Link mit Sprachangabe die Sprache des Links", "1 Jahr bzw. bis Sie sie ändern; aus einem Link nur bis Sie den Browser schließen"],
              ["country", "Cookie", "von Ihnen gewähltes Land für Währung, Datum und Zahlen", "1 Jahr"],
              ["panel_sidebar_collapsed, panel_menu_…, panel_sound_seen_…, panel_first_song_…, panel_tour_2027, panel_blog_seen", "lokaler Speicher", "Ihre Anordnung im Control Panel und bereits gesehene Hinweise", "bis Sie den Speicher löschen"],
              ["vectobeat_less_motion", "lokaler Speicher", "Ihre Wahl von weniger Bewegung", "bis Sie die Wahl zurücknehmen"],
              ["vectobeat_welcome_…", "lokaler Speicher", "Antworten bei der Einrichtung, falls Sie unterbrechen", "bis die Einrichtung fertig ist"],
              ["profile_question", "lokaler Speicher und Sitzungsspeicher", "dass Sie die Frage nach Ihrem Profil beantwortet oder geschlossen haben", "bis Sie den Speicher löschen bzw. den Tab schließen"],
              ["vb_connect", "Cookie", "Schutz beim Verbinden mit Last.fm oder Twitch", "10 Minuten"],
              ["vectobeat-offline-1, Service Worker und Push-Anmeldung", "Zwischenspeicher des Browsers", "Mitteilungen und eine Seite für Momente ohne Internet, nur wenn Sie Mitteilungen einschalten", "bis Sie die Mitteilungen ausschalten oder den Speicher löschen"],
              ["panel_state_…, team_invite_…, vectobeat-playlist-code", "Sitzungsspeicher", "letzter Stand des Players, angenommene Einladung und geteilte Playlist", "bis Sie den Tab schließen"],
            ],
          ),
          p(
            "Alle Einträge sind für den von Ihnen gewünschten Dienst unbedingt erforderlich und brauchen keine Einwilligung (§ 25 Abs. 2 Nr. 2 TDDDG). Weitere Cookies oder Werbe-Kennungen setzen wir nicht.",
          ),
        ],
      },
      {
        id: "discord-anzeige",
        title: "13. Discord-Anzeige auf der Startseite",
        blocks: [p("Die Startseite zeigt, wie viele Mitglieder unseres Discord-Servers online sind. Diese Zahlen holt unser Server bei Discord ab und speichert sie kurz zwischen. Ihr Browser verbindet sich dafür nicht mit Discord.")],
      },
      {
        id: "github",
        title: "14. Beiträge auf GitHub",
        blocks: [
          p(
            "Der Quellcode von VectoBeat liegt auf GitHub. Schreiben Sie dort ein Issue oder einen Beitrag, nutzen Sie GitHub (GitHub, Inc., USA) unter dessen Bedingungen; Ihr Beitrag und Ihr GitHub-Name sind dort öffentlich. Wir lesen und beantworten Beiträge (Art. 6 Abs. 1 lit. f DSGVO, Interesse an der Weiterentwicklung).",
          ),
        ],
      },
      {
        id: "empfaenger",
        title: "15. Empfänger",
        blocks: [
          ul(
            `${HOSTER.name}, ${HOSTER.address}, Deutschland (Hosting, Auftragsverarbeiter);`,
            "Discord Inc., USA: Anmeldung, Bot-Betrieb, Profilbilder;",
            "Stripe Payments Europe, Ltd., Irland, sowie Stripe, Inc. und Stripe, LLC, USA: Zahlungen;",
            "Cloudflare, Inc., USA: Domains und Proxy für das Panel und www.uplytech.de, Auftragsverarbeiter (siehe Abschnitt 3);",
            "CrowdSec SAS, Frankreich: Schutz vor Angriffen (siehe Abschnitt 3);",
            "Let's Encrypt (Internet Security Research Group, USA): Zertifikate, ohne Daten von Ihnen;",
            "GitHub, Inc., USA: nur wenn Sie dort selbst schreiben;",
            "Functional Software, Inc. (Sentry), USA, Auftragsverarbeiter, nur wenn wir die Fehlerberichte eingeschaltet haben: technische Fehlermeldungen von Website und Bot mit der Stelle im Code. IP-Adressen, E-Mail-Adressen, Discord-IDs, Cookies und Formularinhalte entfernen wir vorher auf unserem Server (Art. 6 Abs. 1 lit. f DSGVO, Interesse an einem fehlerfreien Betrieb);",
            "Musikquellen (darunter YouTube), LRCLIB und Radio Browser: nur Suchbegriffe, Links, Titel und Künstler, ohne Ihre Kennung;",
            "Last.fm (CBS Interactive Inc., USA), ListenBrainz (MetaBrainz Foundation, USA) und Twitch (Twitch Interactive, Inc., USA): nur wenn Sie bzw. der Server-Betreiber die Verbindung herstellen (siehe Abschnitt 6);",
            "Google, Mozilla, Apple oder Microsoft, je nach Browser: Zustellung verschlüsselter Mitteilungen, nur wenn Sie sie einschalten (siehe Abschnitt 10);",
            "Behörden, wenn wir gesetzlich dazu verpflichtet sind.",
          ),
        ],
      },
      {
        id: "drittlaender",
        title: "16. Übermittlung in Drittländer",
        blocks: [
          p(
            "Discord, Stripe, Cloudflare und GitHub sitzen in den USA. Für die USA gilt der Angemessenheitsbeschluss der EU-Kommission zum EU-US Data Privacy Framework (Art. 45 DSGVO). Darauf stützen wir die Übermittlung: Discord, Inc., Stripe, LLC, Cloudflare, Inc. und GitHub, Inc. sind dort zertifiziert (Liste auf dataprivacyframework.gov, geprüft am 19.11.2026). Entfällt eine Zertifizierung, gelten die Standardvertragsklauseln der EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO), die diese Anbieter in ihre Verträge zur Auftragsverarbeitung bzw. Datenübermittlung aufgenommen haben. Auch Last.fm, ListenBrainz, Twitch und die Mitteilungsdienste der Browser sitzen in den USA. An sie übermitteln wir nur etwas, wenn Sie die Verbindung oder die Mitteilungen selbst einschalten (Art. 49 Abs. 1 lit. a DSGVO).",
          ),
        ],
      },
      {
        id: "rechte",
        title: "17. Ihre Rechte",
        blocks: [
          p(
            "Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art. 7 Abs. 3).",
          ),
          p(
            `Im Konto unter „Datenschutz“ können Sie Ihre Daten als PDF und in maschinenlesbarer Form als JSON herunterladen (Art. 20 DSGVO). Jeden Export protokollieren wir mit Discord-ID und Zeitpunkt und löschen diesen Eintrag nach 30 Tagen. Ihr Konto können Sie dort auch selbst löschen. Dabei löschen wir Profil, Einstellungen, Sitzungen, Anmeldeereignisse, verknüpfte Konten, Blog-Kommentare, Forenbeiträge und Newsletter-Anmeldungen unter Ihrer Kontakt- oder Discord-E-Mail-Adresse. Eine Anmeldung mit einer anderen Adresse beenden Sie über den Abmeldelink in jeder Ausgabe. Ebenso löschen wir Erfolge, Punkte, Stimmen, Freundschaften, Ihre Bewertung und die Gestaltung Ihres Profils. Forenthemen, die Sie eröffnet haben und auf die andere geantwortet haben, und Ideen, für die andere gestimmt haben, bleiben ohne Ihren Namen stehen. Aufbewahrt bleiben nur Vertragsdaten und Rechnungen (Abschnitt 7, gesetzliche Aufbewahrungspflichten und Verjährung), Support-Anfragen (Abschnitt 8) und Moderationsdaten (Abschnitt 9) bis zum Ende ihrer Fristen. Läuft noch ein bezahlter Plan, kündigen Sie ihn bitte zuerst. Alle anderen Anliegen richten Sie an ${privacyMail}. Damit wir keine Daten an Unbefugte geben, bitten wir um Ihre Discord-ID und antworten über Discord oder die hinterlegte E-Mail-Adresse. Wir antworten innerhalb eines Monats.`,
          ),
          p(
            "**Widerspruchsrecht (Art. 21 DSGVO): Verarbeiten wir Daten auf Grundlage berechtigter Interessen (Art. 6 Abs. 1 lit. f DSGVO), können Sie aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit widersprechen. Wir verarbeiten die Daten dann nicht mehr, es sei denn, wir weisen zwingende schutzwürdige Gründe nach oder die Verarbeitung dient der Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen. Der Verarbeitung für Direktwerbung können Sie jederzeit ohne Angabe von Gründen widersprechen.**",
          ),
        ],
      },
      {
        id: "beschwerde",
        title: "18. Beschwerderecht",
        blocks: [
          p(
            "Sie können sich bei einer Datenschutz-Aufsichtsbehörde beschweren, etwa an Ihrem Wohnort oder bei der für uns zuständigen Behörde: Unabhängiges Landeszentrum für Datenschutz Schleswig-Holstein (ULD), Holstenstraße 98, 24103 Kiel, [www.datenschutzzentrum.de](https://www.datenschutzzentrum.de)",
          ),
        ],
      },
      {
        id: "alter",
        title: "19. Mindestalter",
        blocks: [p("Den kostenlosen Plan können Sie ab 16 Jahren nutzen, bezahlte Pläne ab 18 Jahren. Einwilligungen, etwa für die Reichweitenmessung oder den Newsletter, können Sie ab 16 Jahren selbst erteilen.")],
      },
      {
        id: "automatisiert",
        title: "20. Automatisierte Entscheidungen",
        blocks: [p("Wir treffen keine ausschließlich automatisierten Entscheidungen, die Sie rechtlich oder ähnlich erheblich beeinträchtigen (Art. 22 DSGVO). Der Missbrauchsschutz begrenzt Anfragen höchstens kurzzeitig.")],
      },
      {
        id: "aenderungen",
        title: "21. Änderungen",
        blocks: [p("Wir passen diese Erklärung an, wenn sich unsere Verarbeitung oder die Rechtslage ändert. Es gilt die hier veröffentlichte Fassung.")],
      },
]
