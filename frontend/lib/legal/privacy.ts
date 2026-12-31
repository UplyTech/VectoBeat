import { HOSTER, LEGAL_UPDATED, PANEL_HOST, PRIVACY_EMAIL, mailLink, providerLine } from "./company"
import { p, table, ul, type LegalDocumentSet } from "./types"

const privacyMail = mailLink(PRIVACY_EMAIL)

export const privacy: LegalDocumentSet = {
  de: {
    title: "Datenschutzerklärung",
    lead: `Für die Website und das Panel unter ${PANEL_HOST} und für den Discord-Bot VectoBeat.`,
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "verantwortlicher",
        title: "1. Verantwortlicher",
        blocks: [
          p(`${providerLine("de")}`),
          p(`E-Mail für Datenschutzanfragen: ${privacyMail}`),
          p("Einen Datenschutzbeauftragten haben wir nicht bestellt, weil keine gesetzliche Pflicht dazu besteht."),
        ],
      },
      {
        id: "ueberblick",
        title: "2. Überblick",
        blocks: [
          p(
            "Wir verarbeiten die Daten, die wir für Website, Panel, Bot, Abrechnung und Support brauchen. Wir verkaufen keine Daten und zeigen keine Werbung Dritter. Die Reichweitenmessung läuft nur mit Ihrer Einwilligung und auf unserem eigenen Server.",
          ),
        ],
      },
      {
        id: "hosting",
        title: "3. Hosting und Server-Protokolle",
        blocks: [
          p(
            `Website, Panel, Datenbank, Bot und Audioserver laufen auf einem gemieteten Server von ${HOSTER.name}, ${HOSTER.address}, Deutschland, in Deutschland bzw. der EU. 24fire verarbeitet die Daten für uns als Auftragsverarbeiter (Art. 28 DSGVO).`,
          ),
          p(
            "Beim Aufruf jeder Seite verarbeitet der Server technisch notwendige Daten: IP-Adresse, Datum und Uhrzeit, aufgerufene Adresse, Statuscode, übertragene Datenmenge, Referrer und Browserkennung.",
          ),
          ul(
            "Zweck: Auslieferung der Seiten, Sicherheit, Abwehr von Angriffen, Fehlersuche.",
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am sicheren Betrieb).",
            "Speicherdauer: Zugriffsprotokolle des Webservers (Traefik) mit IP-Adresse 7 Tage. Systemprotokolle des Servers (journald) 30 Tage. Betriebsprotokolle des Bots 14 Tage. Die Konsolenausgaben der Container von Panel und Bot begrenzt Docker nach Größe, nicht nach Zeit: höchstens drei Dateien zu je 10 MB pro Dienst, danach wird die älteste überschrieben.",
          ),
          p(
            "Zum Schutz vor Angriffen prüft CrowdSec auffällige Anfragen anhand der IP-Adresse und blockiert bekannte Angreifer. Erkennt CrowdSec einen Angriff, meldet es ein Signal mit IP-Adresse, Zeitpunkt und Art des Angriffs an CrowdSec SAS, Frankreich, und bezieht von dort die gemeinsame Blockliste der CrowdSec-Gemeinschaft. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (Schutz des Servers und seiner Nutzer).",
          ),
          p(
            "Unsere Domains verwaltet Cloudflare, Inc., USA. Für vectobeat.uplytech.de und www.uplytech.de leitet Cloudflare den Datenverkehr als Proxy durch (Schutz vor Überlastungsangriffen, schnellere Auslieferung). Dabei verarbeitet Cloudflare Ihre IP-Adresse und die Daten der Anfrage für uns als Auftragsverarbeiter nach dem Data Processing Addendum von Cloudflare (Art. 28 DSGVO). Zur Übermittlung in die USA siehe Abschnitt 16.",
          ),
          p("TLS-Zertifikate beziehen wir von Let's Encrypt (Internet Security Research Group, USA). Dabei werden keine Daten von Ihnen übermittelt."),
        ],
      },
      {
        id: "konto",
        title: "4. Anmeldung mit Discord und Benutzerkonto",
        blocks: [
          p(
            "Für das Panel melden Sie sich über Discord an (OAuth2). Discord übermittelt uns Ihre Discord-ID, Benutzer- und Anzeigenamen, Profilbild, E-Mail-Adresse und die Liste Ihrer Server mit Ihren Rechten dort. Solange Sie angemeldet sind und das Panel nutzen, fragen wir diese Liste alle fünf Minuten neu ab, damit entzogene Rechte sofort gelten. Ihr Discord-Passwort erfahren wir nicht.",
          ),
          p(
            "Im Konto speichern wir außerdem, was Sie selbst eintragen oder einstellen, zum Beispiel Name, Anschrift, Telefonnummer, Sprache, Benachrichtigungen, Datenschutz-Einstellungen, verknüpfte Konten und Bot-Einstellungen.",
          ),
          ul(
            "Zweck: Bereitstellung von Konto und Panel.",
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertrag).",
            "Herkunft: Discord Inc. und Ihre eigenen Angaben.",
            "Speicherdauer: bis zur Löschung des Kontos.",
            "Ohne Discord-Anmeldung können Sie das Panel nicht nutzen. Der Bot funktioniert auch ohne Panel-Konto.",
          ),
          p(
            "Gemeinsame Verwaltung mit den anderen Diensten von UplyTech, nur wenn wir sie eingeschaltet haben: Unser Team kann dann in der Verwaltung von UplyTech (api.uplytech.de, ebenfalls von uns betrieben) Pläne, Server-Einstellungen, Tickets, Konten und Rechnungen von VectoBeat ansehen und, außer Konten und Rechnungen, auch ändern. Jeden dieser Zugriffe protokollieren wir mit der Kennung der Person 12 Monate lang. Umgekehrt meldet VectoBeat dorthin, wenn sich der Plan eines Servers ändert (Server-ID, Plan, Stand und Ende), ein Ticket eingeht (Nummer, Herkunft und Dringlichkeit, kein Name und kein Text) oder eine Störung beginnt oder endet. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO, unser Interesse ist, alle Dienste an einer Stelle zu verwalten. Die Meldungen löschen wir dort nach 90 Tagen, nicht zugestellte bei uns nach 7 Tagen.",
          ),
          p(
            "Mit Ihrem UplyTech-Konto verbinden Sie sich nur, wenn Sie das selbst im Konto auswählen (Art. 6 Abs. 1 lit. a DSGVO). Dafür fragen wir UplyTech mit Ihrer Discord-ID nach dem passenden Konto und speichern dessen Kennung und Namen, bis Sie die Verbindung trennen oder Ihr Konto löschen.",
          ),
          p("Nach der Anmeldung lädt Ihr Browser Ihr eigenes Profilbild direkt von Discord (cdn.discordapp.com). Dabei erhält Discord Ihre IP-Adresse."),
          p("Auf öffentlichen Profilseiten lädt Ihr Browser das Profilbild von unserem Server. Unser Server holt es bei Discord ab und hält es bis zu 6 Stunden im Arbeitsspeicher vor. Besucher öffentlicher Profile haben dabei keine Verbindung zu Discord; Discord sieht nur die IP-Adresse unseres Servers."),
        ],
      },
      {
        id: "sicherheit-konto",
        title: "5. Sicherheit des Kontos",
        blocks: [
          ul(
            "Anmeldungen und Sitzungen: Zu jeder Anmeldung speichern wir einen Prüfwert des Sitzungsschlüssels, Zeitpunkt, gekürzte IP-Adresse (bei IPv4 ist die letzte Zahl 0, bei IPv6 bleiben nur die ersten 48 Bit), Browserkennung, ungefähren Ort und den Zeitpunkt der letzten Nutzung. Im Konto sehen Sie Ihre Sitzungen und können einzelne oder alle widerrufen.",
            "Anmeldeverlauf: Nach jeder abgeschlossenen Anmeldung (mit Zwei-Faktor-Anmeldung erst nach dem richtigen Code) speichern wir Discord-ID, Zeitpunkt, eine gekürzte IP-Adresse (bei IPv4 ist die letzte Zahl 0, bei IPv6 bleiben nur die ersten 48 Bit), Land und Stadt, die Cloudflare aus der IP-Adresse ableitet und mitliefert (siehe Abschnitt 3), sowie Browser und Betriebssystem ohne genaue Versionsnummern. Ihren eigenen Verlauf sehen Sie im Konto unter „Sicherheit“ und in Ihrem Datenexport. Daneben sehen ihn nur Mitarbeitende von UplyTech, etwa wenn Sie uns einen fremden Zugriff melden; jeden dieser Zugriffe protokollieren wir (wer, wann, welches Konto). Server-Admins sehen im Sicherheitsprotokoll eines Servers nur ihre eigenen Anmeldungen, nie die anderer Personen.",
            "Warn-E-Mails: Sind Anmelde-Warnungen eingeschaltet (Standard), schreiben wir Ihnen, wenn mehrfach falsche Zwei-Faktor-Codes eingegeben wurden, wenn die Zwei-Faktor-Anmeldung deshalb gesperrt wurde und wenn unser Team sie wieder freigegeben hat.",
            "Zwei-Faktor-Anmeldung: Den geheimen Schlüssel speichern wir verschlüsselt, Ersatzcodes nur als nicht umkehrbaren Prüfwert. Den QR-Code zur Einrichtung erzeugt Ihr Browser selbst, er geht an keinen Dritten.",
            "Protokoll von Verwaltungsaktionen: Greift unser Team auf Ihr Konto ein, etwa um eine gesperrte Zwei-Faktor-Anmeldung freizugeben oder Ihren Anmeldeverlauf einzusehen, speichern wir, wer das wann für welches Konto getan hat.",
            "Protokoll der API-Schlüssel: Wird ein API-Schlüssel eines Servers erstellt, geändert oder widerrufen, speichern wir das mit Discord-ID und Namen der handelnden Person. Wird ein API-Schlüssel benutzt, speichern wir nur Zeitpunkt und Namen des Schlüssels, keine IP-Adresse. Alle mit Panel-Zugriff auf den Server sehen dieses Protokoll. Speicherdauer: 12 Monate.",
          ),
          ul(
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (Schutz Ihres Kontos vor unbefugtem Zugriff, Nachvollziehbarkeit von Eingriffen) und Art. 32 DSGVO.",
            "Speicherdauer: Sitzungsdaten 90 Tage nach Ende der Sitzung (Abmeldung, Widerruf oder Ablauf 7 Tage nach der Anmeldung); Anmeldeverlauf 90 Tage nach der Anmeldung. Protokoll von Verwaltungsaktionen 90 Tage.",
          ),
        ],
      },
      {
        id: "bot",
        title: "6. Der Bot in Discord-Servern",
        blocks: [
          p("Lädt ein Server-Betreiber VectoBeat ein, verarbeitet der Bot Daten der Mitglieder, die ihn nutzen, auch ohne Panel-Konto:"),
          ul(
            "Discord-IDs von Server, Kanälen und Nutzern, Rollen und Rechte, soweit für Befehle und DJ-Rechte nötig;",
            "Befehle und ihre Inhalte, zum Beispiel Suchbegriffe, dazu Warteschlangen und Wiedergabestatus;",
            "gespeicherte Playlists und Server-Einstellungen, darunter der gewählte Musik-Kanal, und die ID der Nachricht, die den laufenden Titel zeigt;",
            "den Verlauf der letzten 500 Lieder eines Servers. Ihre Discord-ID steht dort 24 Stunden bei den Liedern, die Sie hinzugefügt haben, danach nur noch, wenn Sie der Statistik über Sie zugestimmt haben;",
            "Ihre Lieblingslieder, wenn Sie welche speichern (höchstens 500), zu Ihrer Discord-ID;",
            "Ihr Begrüßungslied, wenn Sie mit /greeting set eines wählen, und Ihre Zustimmung, dass der Bot auf Ihren Spielstart reagieren darf, beides zu Ihrer Discord-ID;",
            "Fehler- und Betriebsprotokolle.",
          ),
          p(
            "Suchbegriffe und Titel-Links gibt unser Audioserver (Lavalink) an die jeweilige Musikquelle weiter, um den Titel zu finden. Dabei sieht die Quelle nur die IP-Adresse unseres Servers. Liedtexte fragen wir mit Titel und Künstler bei LRCLIB (lrclib.net) ab. Suchen Sie mit /radio einen Radiosender, geht Ihr Suchtext an Radio Browser (radio-browser.info), ein offenes Senderverzeichnis. Schaltet ein Server den Streamer-Modus ein, fragt der Bot bei YouTube mit dem Link des Videos nach, von welchem Kanal es stammt. Sie sehen nur die IP-Adresse unseres Servers, nicht Ihre Kennung. Auch die Titelbilder der Lieder holt im Control Panel unser Server, Ihr Browser hat keine Verbindung zu den Musikdiensten. Für Empfehlungen speichern wir, welche Titel nacheinander gespielt wurden, mit der Server-ID, ohne Bezug zu einzelnen Personen.",
          ),
          ul(
            "Zweck: Musikwiedergabe und Bot-Funktionen.",
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO gegenüber Nutzern mit Vertrag; Art. 6 Abs. 1 lit. f DSGVO gegenüber anderen Server-Mitgliedern (den vom Server gewünschten Dienst erbringen).",
            "Speicherdauer: Warteschlangen bis zum automatischen Ablauf; Playlists und Server-Einstellungen, bis der Server-Betreiber sie löscht oder die Löschung verlangt; die ID der Player-Nachricht, bis der Bot sie ersetzt oder entfernt; Lieblingslieder, bis Sie sie löschen (/favorites clear oder /privacy stats delete) oder Ihr Konto löschen; Empfehlungsprotokoll 90 Tage; Bot-Protokolle 14 Tage.",
          ),
          p(
            "Spiele: Ist diese Funktion eingeschaltet, schickt Discord dem Bot den Aktivitätsstatus der Mitglieder. Der Bot verwirft ihn sofort, außer Sie haben mit /privacy games oder im Konto zugestimmt (Art. 6 Abs. 1 lit. a DSGVO). Dann merkt er sich den Namen des Spiels nur im Arbeitsspeicher, solange Sie spielen. Gespeichert wird nur Ihre Zustimmung, bis Sie sie an denselben Stellen widerrufen. Das Begrüßungslied löschen Sie mit /greeting remove. Beides löscht auch /privacy stats delete und das Löschen des Kontos.",
          ),
          p("Spielt der Bot in mehreren Sprachkanälen zugleich, helfen weitere Bots von uns (VectoBeat 2, 3 …). Sie verarbeiten dieselben Daten zu demselben Zweck, lesen aber keine Nachrichten."),
          p(
            "Verbindungen zu anderen Diensten entstehen nur, wenn Sie sie selbst herstellen (Art. 6 Abs. 1 lit. a DSGVO). Verbinden Sie im Konto Last.fm oder ListenBrainz, senden wir Titel, Künstler, Länge und Zeitpunkt der Lieder dorthin, die Sie mit dem Bot mindestens zur Hälfte oder vier Minuten lang gehört haben. Dafür prüft der Bot, ob Sie im Sprachkanal sind. Verbindet ein Server-Betreiber Twitch, schreibt VectoBeat Titel und Künstler neuer Lieder in dessen Twitch-Chat. Erstellt er eine Einblendung für Streams, zeigt eine geheime Adresse das laufende Lied, ohne Namen von Mitgliedern. Wir speichern den Zugangsschlüssel verschlüsselt, den Kontonamen beim Dienst, Ihre Discord-ID sowie die Zeitpunkte von Verbindung und letzter Nutzung. Trennen können Sie jederzeit im Konto bzw. im Control Panel; der Schlüssel wird dann sofort gelöscht, ebenso mit dem Konto.",
          ),
          p("Für diese Verarbeitung sind wir selbst verantwortlich."),
        ],
      },
      {
        id: "zahlungen",
        title: "7. Bezahlte Pläne und Unterstützung (Stripe)",
        blocks: [
          p(
            "Bezahlte Pläne und freiwillige Zahlungen über „Unterstützen“ wickeln wir über Stripe Payments Europe, Ltd., Irland, ab. Zahlungsdaten, Rechnungsanschrift und gegebenenfalls Ihre USt-IdNr. geben Sie auf den Seiten von Stripe ein. Von Stripe erhalten wir Name, E-Mail-Adresse, Anschrift, Kundennummer sowie Abo- und Zahlungsstatus, aber keine vollständigen Karten- oder Kontodaten. Bei der Bestellung fragen wir keine Telefonnummer ab und geben keine an Stripe weiter.",
          ),
          ul(
            "Zweck: Vertragsschluss, Zahlung, Rechnung, steuerliche Pflichten.",
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO; für die Aufbewahrung Art. 6 Abs. 1 lit. c DSGVO in Verbindung mit § 147 AO und § 14b UStG.",
            "Stripe verarbeitet Daten teils als unser Auftragsverarbeiter, teils als eigener Verantwortlicher, etwa zur Betrugsprävention. Stripe kann Daten an Stripe, Inc. in den USA übermitteln. Hinweise von Stripe: [stripe.com/de/privacy](https://stripe.com/de/privacy)",
            "Speicherdauer: Rechnungen und Buchungsbelege 8 Jahre; übrige Vertragsdaten (Plan, Server, Laufzeit, Status) 3 Jahre ab dem Ende des Jahres, in dem der Vertrag endete (Verjährung, §§ 195, 199 BGB).",
          ),
          p("Bei der Bestellung speichern wir außerdem, dass und wann Sie bestätigt haben, mindestens 18 Jahre alt zu sein, und wann Sie verlangt haben, dass wir vor Ablauf der Widerrufsfrist beginnen."),
          p("Kündigen Sie über die Schaltfläche „Verträge hier kündigen“, speichern wir Ihre Angaben (E-Mail-Adresse, außerdem falls angegeben Name, Discord-ID, Vertrag, Art und Grund der Kündigung, gewünschtes Vertragsende) mit dem Zeitpunkt des Eingangs und leiten sie an unseren Support weiter. An die angegebene E-Mail-Adresse schicken wir eine Eingangsbestätigung ohne Ihre frei eingegebenen Angaben. Gehört die Adresse zu einem Konto bei uns oder zu einem Kunden bei Stripe (dafür gleichen wir sie mit unseren Konten und bei Stripe ab), enthält sie einen Bestätigungslink (7 Tage gültig, von uns nur als Prüfwert gespeichert). Klicken Sie ihn, suchen wir bei uns und bei Stripe laufende Abos zu dieser E-Mail-Adresse, beenden sie zum Ende der Laufzeit und schicken das Enddatum an diese Adresse und an eine abweichende Konto-Adresse. Nennt die Kündigung ein Konto bei uns (Discord-ID oder E-Mail-Adresse), schicken wir der hinterlegten Konto-Adresse einen kurzen Hinweis mit Referenz und Eingangszeit, damit niemand unbemerkt für ein fremdes Konto kündigen kann (Art. 6 Abs. 1 lit. c DSGVO in Verbindung mit § 312k BGB). Speicherdauer: 3 Jahre ab Ende des Jahres, in dem die Kündigung eingegangen ist."),
        ],
      },
      {
        id: "kontakt",
        title: "8. Kontakt und Support",
        blocks: [
          p("Schreiben Sie uns über das Kontaktformular, den Support-Desk, den Chat im Control Panel, mit dem Befehl /ticket auf Discord oder per E-Mail, verarbeiten wir Ihre Angaben (Name, E-Mail-Adresse, Nachricht, gegebenenfalls Firma) und unsere Antworten. Beim Chat und auf Discord speichern wir außerdem Ihre Discord-ID und den Server, um den es geht. Auf Fragen von Discord antwortet unser Bot mit einer privaten Nachricht."),
          p("Stand des Bots: Nur wenn Sie zustimmen, speichern wir mit Ihrer Frage, ob der Bot auf dem Server verbunden ist und spielt, die Lautstärke und die Zahl der Zuhörer und der Lieder in der Warteschlange. Titel und Namen sind nicht dabei (Art. 6 Abs. 1 lit. a DSGVO)."),
          p("Einblick in das Control Panel eines Servers: Unser Support kann im Rahmen eines Tickets darum bitten. Zu sehen sind Einstellungen, DJ-Rollen und was gerade läuft, erst nachdem jemand, der den Server verwaltet, es für eine gewählte Zeit erlaubt hat. Anfragen, Entscheidungen und jeden Blick speichern wir mit Namen und Zeitpunkt; die Verwalter des Servers sehen das im Control Panel, können den Einblick jederzeit beenden und Anfragen ganz abstellen (Art. 6 Abs. 1 lit. a und f DSGVO). Speicherdauer: 12 Monate."),
          p("Bot rund um die Uhr: Fragen Sie das für einen kostenlosen Server an, speichern wir Server-ID, Servernamen, Ihre Discord-ID und Ihre Begründung, um darüber zu entscheiden (Art. 6 Abs. 1 lit. b DSGVO). Speicherdauer: solange es freigegeben ist, sonst 12 Monate."),
          ul(
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO, wenn es um einen Vertrag geht; sonst Art. 6 Abs. 1 lit. f DSGVO (Beantwortung Ihrer Anfrage).",
            "Speicherdauer: 12 Monate nach der letzten Nachricht; betrifft sie einen Vertrag, 3 Jahre ab dem Ende des Jahres der letzten Nachricht. Als vertragsbezogen gelten Anfragen zu Rechnung, Zahlung, Erstattung, Abo oder Plan, Kündigung und Widerruf, im Support-Desk das Thema „Billing“.",
          ),
          p("Concierge- und Success-Pod-Anfragen (Enterprise-Plan): Wir speichern Server, Plan, Ihre Kontaktangabe, Ihre Beschreibung, Status, Bearbeiter und Notizen. Speicherdauer: 12 Monate nach der letzten Bearbeitung."),
          p("Ansprechpartner für Enterprise-Server: Unser Team trägt Name, E-Mail-Adresse und Discord-Namen der Ansprechperson sowie Eskalationshinweise ein; alle mit Panel-Zugriff auf den Server sehen sie. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO. Wir löschen den Eintrag, wenn der Server keinen bezahlten Plan mehr hat und der Eintrag seit 12 Monaten nicht geändert wurde."),
        ],
      },
      {
        id: "forum",
        title: "9. Forum, Community und öffentliches Profil",
        blocks: [
          p("Beiträge im Forum, Ideen, vorgeschlagene Playlists und Kommentare im Blog sind mit Ihrem Anzeigenamen öffentlich sichtbar. Ihr Profil ist versteckt, bis Sie es zeigen. Danach fragen wir nach der ersten Anmeldung einmal; ohne Antwort bleibt es versteckt (Art. 25 Abs. 2 DSGVO). Zeigen und verstecken können Sie es jederzeit im Profil."),
          ul(
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.",
            "Moderation: Meldungen, Verwarnungen, Sperren und Einsprüche speichern wir mit Grund, Zeitpunkt und beteiligten Moderatoren (Art. 6 Abs. 1 lit. c DSGVO in Verbindung mit Art. 16 bis 18 DSA und Art. 6 Abs. 1 lit. f DSGVO).",
            "Speicherdauer: Beiträge, bis Sie sie oder Ihr Konto löschen; Moderationsdaten 12 Monate nach der Maßnahme; ein Einspruch wird mit seiner Maßnahme gelöscht.",
            "Forum-Protokoll: Aktionen im Forum (Beitrag erstellt, geändert, gelöscht oder moderiert) speichern wir mit Discord-ID, Namen und Rolle der handelnden Person, um Missbrauch nachvollziehen zu können (Art. 6 Abs. 1 lit. f DSGVO). Speicherdauer: 12 Monate.",
            "Zugang zum Schreiben: Vor dem Schreiben fragt unser Bot bei Discord, ob Sie auf unserem Discord-Server sind. Wir speichern die Antwort, die Namen Ihrer dort hervorgehobenen Rollen und wann Sie den Forenregeln zugestimmt haben. Die Rollennamen stehen neben Ihren Beiträgen.",
            "Prüfung von Texten: Enthält ein Text ein Wort von unserer Liste oder melden ihn mehrere Personen, ist er erst sichtbar, wenn ein Mensch ihn angesehen hat. Wird ein Text entfernt, erfahren Sie den Grund über eine private Nachricht des Bots. Wer etwas gemeldet hat, sagen wir nicht weiter.",
            "Verbindung mit Discord: Fragen aus dem Forum veröffentlicht unser Bot auch auf unserem Discord-Server. Antworten in den Threads dort übernimmt er ins Forum, ohne Ihren Namen und ohne Ihre Discord-ID (Art. 6 Abs. 1 lit. f DSGVO, unser Interesse ist, dass Lösungen für alle auffindbar sind). Ihren Namen zeigen wir nur mit Ihrer Einwilligung über den Knopf im Thread (Art. 6 Abs. 1 lit. a DSGVO). Mit „Nicht ins Forum“ widersprechen Sie der Übernahme. Löschen Sie eine Nachricht auf Discord, löschen wir sie auch im Forum. Nachrichten in anderen Kanälen übernimmt der Bot nicht.",
            "Abstimmungen und Bewertungen: Für Ideen und Playlists speichern wir Ihre Stimme mit Ihrer Discord-ID, damit jede Person nur einmal abstimmt; öffentlich ist nur die Summe. Bewertungen speichern wir mit dem Namen, den Sie angeben, und ob VectoBeat beim Absenden auf einem Ihrer Server war. Wir zeigen sie nur mit Ihrer Einwilligung; löschen können Sie sie auf der Seite „Bewertungen“.",
            "Erfolge, Punkte und Freunde: Zu Ihrer Discord-ID speichern wir erreichte Erfolge, das Punktekonto mit jeder Buchung, eingetauschte Pro-Tage und bestätigte Freundschaften. Musik-Erfolge entstehen nur, wenn Sie Ihre persönliche Musik-Statistik eingeschaltet haben; schalten Sie sie aus, löschen wir diese Erfolge und ihre Punkte. Erfolge eines Servers berechnen wir aus Summen ohne Personenbezug.",
            "Ranglisten: Auf Ihrem Server und bei Freunden, die beide zugestimmt haben, erscheinen Sie nur mit eingeschalteter Musik-Statistik. In die Rangliste über alle Server kommen Sie nur, wenn Sie zusätzlich dafür einwilligen (Art. 6 Abs. 1 lit. a DSGVO); den Schalter finden Sie im Profil.",
            "Profil: Titelbild, Farbe, Reihenfolge und Lieblingslieder speichern wir, bis Sie sie ändern oder Ihr Konto löschen. Plattenhüllen zeichnen wir selbst, dafür wird keine andere Seite aufgerufen.",
            "Server des Monats und Hörparty: Wer einen Server anmeldet, dessen Discord-ID speichern wir zusammen mit der Server-ID, dem Servernamen und den Angaben dazu, bis die Anmeldung zurückgenommen wird. Gezeigt wird der Server nur nach Auswahl und nur mit dieser Zustimmung.",
            "Mittesten und Startmonat: Wer sich als Tester anmeldet, dessen Discord-ID und Namen speichern wir mit der Server-ID, dem Servernamen und dem freiwilligen Wunsch, bis die Anmeldung auf der Seite „Mittesten“ zurückgenommen oder das Konto gelöscht wird. Den Namen zeigen wir nur mit Zustimmung. Beim Startmonat speichern wir Server-ID, Servernamen, Zeitraum und die Discord-ID der Person, die ihn genommen hat; die Discord-ID entfällt mit der Kontolöschung.",
            "Übersetzungen: Schlagen Sie auf der Seite „Übersetzen“ einen Text vor, speichern wir ihn mit Ihrer Discord-ID, um ihn zu prüfen (Art. 6 Abs. 1 lit. f DSGVO). Ihren Namen zeigen wir in der Mitmachliste nur mit Ihrer Einwilligung, die Sie dort jederzeit zurücknehmen können. Abgelehnte Vorschläge löschen wir nach 12 Monaten. Übernommene bleiben Teil von Website und Bot, nach einer Kontolöschung ohne Namen und Discord-ID.",
            "Anmeldung als Übersetzer: Melden Sie sich für eine Sprache an, speichern wir Ihre Discord-ID, den Namen, den Sie angeben, die Sprache, Ihre Angaben dazu, warum Sie mitmachen möchten, und unsere Entscheidung mit Datum und Nachricht, um die Anmeldung zu bearbeiten und Ihnen den Arbeitsplatz für Übersetzer freizuschalten (Art. 6 Abs. 1 lit. b DSGVO). Ihren Namen zeigen wir auf der Seite „Übersetzen“ nur mit Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die Sie dort jederzeit zurücknehmen können. Speicherdauer: bis Sie die Anmeldung zurücknehmen oder Ihr Konto löschen; lehnen wir sie ab oder beenden wir die Mitarbeit, 90 Tage ab dieser Entscheidung.",
          ),
        ],
      },
      {
        id: "emails",
        title: "10. E-Mails und Newsletter",
        blocks: [
          p(
            "Dienst-E-Mails wie Willkommensnachricht, Sicherheitswarnungen und Antworten auf Tickets senden wir zur Vertragserfüllung bzw. zum Schutz Ihres Kontos (Art. 6 Abs. 1 lit. b und f DSGVO). Alle E-Mails verschicken wir über unseren eigenen Mailserver auf dem in Abschnitt 3 genannten Server, ohne weiteren Dienstleister.",
          ),
          p(
            "Den Newsletter senden wir nur mit Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Er nennt freitags die Artikel, die seit der letzten Ausgabe im Blog erschienen sind; gab es keine, kommt keine E-Mail. Ab und zu schreiben wir darin auch über neue Funktionen, Veranstaltungen, Wartung oder Ausfälle. Nach der Anmeldung schicken wir Ihnen eine E-Mail mit einem Bestätigungslink. Erst wenn Sie ihn nutzen, erhalten Sie den Newsletter (Double-Opt-in). Wir speichern Ihre E-Mail-Adresse, optional Ihren Namen, den Zeitpunkt der Anmeldung, wann die Bestätigungs-E-Mail verschickt wurde und wann Sie bestätigt haben, um die Einwilligung nachweisen zu können (Art. 7 Abs. 1 DSGVO). Jede Newsletter-E-Mail enthält einen Abmeldelink; die Abmeldung löscht Ihre Adresse aus der Liste. Abmelden können Sie sich auch per E-Mail an " +
              privacyMail +
              ". Nicht bestätigte Anmeldungen löschen wir nach 30 Tagen.",
          ),
          p(
            "Auf Wunsch schreiben wir Ihnen eine E-Mail, wenn jemand auf Ihre Frage im Forum antwortet oder eine Ihrer Ideen fertig ist. Beides ist aus, bis Sie es einschalten (Art. 6 Abs. 1 lit. a DSGVO). Wir speichern, seit wann es eingeschaltet ist. Ausschalten können Sie es im Profil oder über den Link in jeder dieser E-Mails.",
          ),
          p(
            "Mitteilungen auf Ihr Gerät (Web Push) senden wir nur, wenn Sie sie im Konto einschalten und Ihr Browser es erlaubt (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG): Ihr Lied ist als Nächstes dran, ein geplanter Abend beginnt, der Bot ist offline oder wieder da, der Support hat geantwortet. Wir speichern je Gerät verschlüsselt die Adresse und die Schlüssel, die Ihr Browser dafür erzeugt, außerdem Browser und System, Sprache, Ihre Auswahl, die gewählten Server und den Zeitpunkt der letzten Mitteilung. Zugestellt wird über den Dienst Ihres Browsers (Google, Mozilla, Apple oder Microsoft). Er sieht, dass eine Mitteilung kommt, kann den verschlüsselten Inhalt aber nicht lesen. Schalten Sie alles aus, entfernen Sie das Gerät oder löschen Sie das Konto, löschen wir den Eintrag sofort; ebenso, wenn der Dienst meldet, dass es das Gerät nicht mehr gibt.",
          ),
          p(
            "Solange bezahlte Pläne noch nicht gekauft werden können, können Sie sich mit dem Knopf „Sag mir Bescheid, wenn es losgeht“ eintragen. Sie erhalten dann eine einzige E-Mail, sobald der Verkauf beginnt. Auch das geschieht nur mit Ihrer Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Sind Sie angemeldet, verwenden wir die von Discord bestätigte E-Mail-Adresse Ihres Kontos und speichern Ihre Discord-ID dazu; sonst gilt der Eintrag erst, wenn Sie den Link in unserer Bestätigungs-E-Mail nutzen. Wir speichern außerdem Ihre Sprache und die Zeitpunkte von Eintrag und Bestätigung. Abmelden können Sie sich über denselben Knopf, solange Sie angemeldet sind, per Link in der E-Mail oder per E-Mail an " +
              privacyMail +
              ". Nach dem Versand löschen wir den Eintrag, spätestens nach 12 Monaten; nicht bestätigte Einträge nach 30 Tagen.",
          ),
        ],
      },
      {
        id: "reichweite",
        title: "11. Reichweitenmessung (nur mit Einwilligung)",
        blocks: [
          p(
            "Wählen Sie im Banner „Akzeptieren“, erfassen wir bei jedem Seitenaufruf: aufgerufene Seite ohne Parameter, verweisende Seite ohne Parameter, Land, Browserkennung, Zeitpunkt und statt Ihrer IP-Adresse einen mit einem geheimen Schlüssel gebildeten Prüfwert (HMAC-SHA256). Damit zählen wir verschiedene Besucher, ohne die Adresse zu speichern. Die Messung läuft auf unserem Server, Dritte sind nicht beteiligt.",
          ),
          ul(
            "Rechtsgrundlage: Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG.",
            "Speicherdauer: 14 Monate.",
            "Widerruf: jederzeit über „Datenschutz-Einstellungen“ unten auf jeder Seite oder im Konto unter „Datenschutz“. Sind Sie angemeldet, speichern wir Ihre Entscheidung auch im Konto, damit sie auf allen Geräten gilt.",
          ),
        ],
      },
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
    ],
  },
  en: {
    title: "Privacy policy",
    lead: `For the website and panel at ${PANEL_HOST} and for the VectoBeat Discord bot.`,
    updated: LEGAL_UPDATED,
    sections: [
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
      {
        id: "zahlungen",
        title: "7. Paid plans and support payments (Stripe)",
        blocks: [
          p(
            "Paid plans and voluntary payments via \"Support us\" are processed by Stripe Payments Europe, Ltd., Ireland. You enter payment data, billing address and, where applicable, your VAT ID on Stripe's pages. From Stripe we receive name, email address, address, customer number and subscription and payment status, but no full card or account data. We ask for no phone number when you order and pass none to Stripe.",
          ),
          ul(
            "Purpose: concluding the contract, payment, invoice, tax obligations.",
            "Legal basis: Art. 6(1)(b) GDPR; for retention Art. 6(1)(c) GDPR in conjunction with Section 147 AO and Section 14b UStG.",
            "Stripe processes data partly as our processor and partly as an independent controller, for example for fraud prevention. Stripe may transfer data to Stripe, Inc. in the USA. Stripe's notice: [stripe.com/privacy](https://stripe.com/privacy)",
            "Retention: invoices and accounting records 8 years; other contract data (plan, server, term, status) 3 years from the end of the year in which the contract ended (limitation period, §§ 195, 199 BGB).",
          ),
          p("When you order, we also store that and when you confirmed that you are at least 18 years old, and when you requested that we start before the withdrawal period ends."),
          p("If you cancel with the button \"Cancel contracts here\", we store your details (email address and, if given, name, Discord ID, contract, kind of and reason for the cancellation, requested end date) with the time of receipt and forward them to our support. We send a confirmation of receipt without the details you typed in to the email address you entered. If the address belongs to an account with us or to a customer at Stripe (for this we compare it with our accounts and at Stripe), it contains a confirmation link (valid for 7 days, stored by us only as a check value). If you click it, we look for running subscriptions with this email address in our records and at Stripe, end them at the end of the term and send the end date to this address and to a different account address. If the cancellation names an account with us (Discord ID or email address), we send the stored account address a short notice with reference and time of receipt, so nobody can cancel for someone else's account unnoticed (Art. 6(1)(c) GDPR in conjunction with Section 312k BGB). Retention: 3 years from the end of the year in which the cancellation was received."),
        ],
      },
      {
        id: "kontakt",
        title: "8. Contact and support",
        blocks: [
          p("If you write to us via the contact form, the support desk, the chat in the Control Panel, the command /ticket on Discord or email, we process your details (name, email address, message, company if given) and our replies. For the chat and on Discord we also store your Discord ID and the server it is about. Questions from Discord are answered by our bot in a private message."),
          p("State of the bot: only if you agree, we store with your question whether the bot is connected and playing on the server, the volume and the number of listeners and of songs in the queue. Titles and names are not included (Art. 6(1)(a) GDPR)."),
          p("Looking into the Control Panel of a server: our support can ask for it as part of a ticket. Visible are settings, DJ roles and what is playing, only after somebody who manages the server has allowed it for a chosen time. We store requests, decisions and every look with name and time; the people who manage the server see this in the Control Panel, can end it at any time and can switch off requests altogether (Art. 6(1)(a) and (f) GDPR). Retention: 12 months."),
          p("Bot around the clock: if you ask for this for a free server, we store the server ID, server name, your Discord ID and your reason in order to decide (Art. 6(1)(b) GDPR). Retention: as long as it is granted, otherwise 12 months."),
          ul(
            "Legal basis: Art. 6(1)(b) GDPR if it concerns a contract; otherwise Art. 6(1)(f) GDPR (answering your request).",
            "Retention: 12 months after the last message; if it concerns a contract, 3 years from the end of the year of the last message. Requests about invoices, payments, refunds, subscriptions or plans, cancellation and withdrawal count as contract-related, in the support desk the topic \"Billing\".",
          ),
          p("Concierge and success pod requests (Enterprise plan): we store server, plan, your contact details, your description, status, assignee and notes. Retention: 12 months after the last activity."),
          p("Contact person for Enterprise servers: our team enters the name, email address and Discord name of the contact person and escalation notes; everyone with panel access to the server can see them. Legal basis: Art. 6(1)(b) GDPR. We delete the entry once the server no longer has a paid plan and the entry has not been changed for 12 months."),
        ],
      },
      {
        id: "forum",
        title: "9. Forum, community and public profile",
        blocks: [
          p("Forum posts, ideas, suggested playlists and blog comments are public together with your display name. Your profile is hidden until you show it. We ask you once after your first sign-in; without an answer it stays hidden (Art. 25(2) GDPR). You can show or hide it at any time in your profile."),
          ul(
            "Legal basis: Art. 6(1)(b) GDPR.",
            "Moderation: we store reports, warnings, bans and appeals with reason, time and the moderators involved (Art. 6(1)(c) GDPR in conjunction with Art. 16 to 18 DSA, and Art. 6(1)(f) GDPR).",
            "Retention: posts until you delete them or your account; moderation data 12 months after the measure; an appeal is deleted together with its measure.",
            "Forum log: we store actions in the forum (post created, edited, deleted or moderated) with the Discord ID, name and role of the person acting, so that abuse can be traced (Art. 6(1)(f) GDPR). Retention: 12 months.",
            "Permission to write: before you write, our bot asks Discord whether you are on our Discord server. We store the answer, the names of your roles that are highlighted there, and when you agreed to the forum rules. The role names stand next to your posts.",
            "Checking texts: if a text contains a word from our list, or several people report it, it is only visible once a person has looked at it. If a text is removed, the bot tells you the reason in a private message. We do not pass on who reported something.",
            "Connection to Discord: our bot also publishes questions from the forum on our Discord server. It takes answers from the threads there into the forum, without your name and without your Discord ID (Art. 6(1)(f) GDPR; our interest is that everybody can find solutions). We show your name only with your consent, given with the button in the thread (Art. 6(1)(a) GDPR). With \"Not in the forum\" you object to this. If you delete a message on Discord, we delete it in the forum too. The bot takes no messages from other channels.",
            "Votes and reviews: for ideas and playlists we store your vote with your Discord ID, so that everybody votes only once; only the sum is public. We store reviews with the name you enter and whether VectoBeat was on one of your servers when you sent it. We show them only with your consent; you can delete yours on the page \"Reviews\".",
            "Achievements, points and friends: with your Discord ID we store achievements, the points account with every booking, exchanged Pro days and confirmed friendships. Music achievements only come about if you have switched on your personal music statistics; if you switch them off, we delete these achievements and their points. We calculate the achievements of a server from sums that do not refer to individual people.",
            "Rankings: on your server and among friends who have both agreed you only appear with your music statistics switched on. You only get into the ranking over all servers if you also consent to that (Art. 6(1)(a) GDPR); the switch is in your profile.",
            "Profile: we store cover, colour, order and favourite songs until you change them or delete your account. We draw the record sleeves ourselves, no other site is contacted for them.",
            "Server of the month and listening party: we store the Discord ID of whoever signs up a server together with the server ID, its name and the details given, until the sign-up is taken back. A server is only shown after it was chosen and only with this consent.",
            "Testing and start month: we store the Discord ID and name of whoever signs up as a tester together with the server ID, its name and the optional wish, until the sign-up is taken back on the page “Test with us” or the account is deleted. We only show the name with consent. For the start month we store the server ID, its name, the period and the Discord ID of the person who took it; that Discord ID goes when the account is deleted.",
            "Translations: if you suggest a text on the page \"Translate\", we store it with your Discord ID in order to check it (Art. 6(1)(f) GDPR). We show your name on the list of helpers only with your consent, which you can withdraw there at any time. We delete declined suggestions after 12 months. Accepted ones stay part of the website and the bot, without name and Discord ID after you delete your account.",
            "Sign-up as a translator: if you sign up for a language, we store your Discord ID, the name you give, the language, what you write about why you would like to help, and our decision with its date and message, in order to handle the sign-up and to open the translators' workspace for you (Art. 6(1)(b) GDPR). We show your name on the page \"Translate\" only with your consent (Art. 6(1)(a) GDPR), which you can withdraw there at any time. Retention: until you take the sign-up back or delete your account; if we decline it or end the cooperation, 90 days from that decision.",
          ),
        ],
      },
      {
        id: "emails",
        title: "10. Emails and newsletter",
        blocks: [
          p(
            "We send service emails such as the welcome message, security warnings and ticket replies to perform the contract or to protect your account (Art. 6(1)(b) and (f) GDPR). All emails go out through our own mail server on the server named in section 3, without any further provider.",
          ),
          p(
            "We send the newsletter only with your consent (Art. 6(1)(a) GDPR). On Fridays it lists the articles that have appeared in the blog since the last issue; if there were none, no email is sent. From time to time we also use it to write about new features, events, maintenance or outages. After you sign up we send you an email with a confirmation link. You only receive the newsletter once you use it (double opt-in). We store your email address, optionally your name, the time of sign-up, when the confirmation email was sent and when you confirmed, so we can prove your consent (Art. 7(1) GDPR). Every newsletter email contains an unsubscribe link; unsubscribing deletes your address from the list. You can also unsubscribe by email to " +
              privacyMail +
              ". Unconfirmed sign-ups are deleted after 30 days.",
          ),
          p(
            "If you want, we send you an email when somebody answers your question in the forum or when one of your ideas is done. Both are off until you switch them on (Art. 6(1)(a) GDPR). We store since when they are on. You can switch them off in your profile or with the link in each of these emails.",
          ),
          p(
            "We only send messages to your device (web push) if you switch them on in your account and your browser allows it (Art. 6(1)(a) GDPR, Section 25(1) TDDDG): your song is next, a planned evening begins, the bot is offline or back, support has answered. For each device we store, in encrypted form, the address and keys your browser creates for this, and also browser and system, language, your choices, the chosen servers and the time of the last message. The service of your browser delivers them (Google, Mozilla, Apple or Microsoft). It sees that a message arrives but cannot read the encrypted content. If you switch everything off, remove the device or delete the account, we delete the entry at once; the same happens when the service reports that the device no longer exists.",
          ),
          p(
            "As long as paid plans cannot be bought yet, you can use the button \"Tell me when it starts\". You then get one single email once sales begin. This, too, happens only with your consent (Art. 6(1)(a) GDPR). If you are signed in, we use the email address of your account that Discord has verified and store your Discord ID with it; otherwise the entry only counts once you use the link in our confirmation email. We also store your language and the times of entry and confirmation. You can withdraw with the same button while signed in, with the link in the email, or by email to " +
              privacyMail +
              ". We delete the entry after the email has been sent, at the latest after 12 months; unconfirmed entries after 30 days.",
          ),
        ],
      },
      {
        id: "reichweite",
        title: "11. Audience measurement (consent only)",
        blocks: [
          p(
            "If you choose \"Accept\" in the banner, we record for each page view: the page without parameters, the referring page without parameters, country, browser identifier, time and, instead of your IP address, a value computed from it with a secret key (HMAC-SHA256). It lets us count distinct visitors without storing the address. The measurement runs on our server; no third parties are involved.",
          ),
          ul(
            "Legal basis: Art. 6(1)(a) GDPR and Section 25(1) TDDDG.",
            "Retention: 14 months.",
            "Withdrawal: at any time via \"Privacy settings\" at the bottom of every page or in your account under \"Privacy\". If you are signed in, we also store your choice in the account so it applies on all devices.",
          ),
        ],
      },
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
    ],
  },
}
