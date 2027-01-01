/** Hosting, account and bot. */
import { HOSTER, providerLine } from "../company"
import { p, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const DE_ACCOUNT: LegalSection[] = [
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
]
