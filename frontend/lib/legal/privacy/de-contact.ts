/** Payments, contact, forum and mails. */
import { p, ul, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const DE_CONTACT: LegalSection[] = [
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
]
