/** Contract, prices and how it ends. */
import { CONSUMER_CONTRACT_PHONE, OPEN, PANEL_HOST, providerLine } from "../company"
import { p, type LegalSection } from "../types"
import { supportMail } from "./shared"

export const DE_CONTRACT: LegalSection[] = [
      {
        id: "geltung",
        title: "§ 1 Geltungsbereich und Anbieter",
        blocks: [
          p(`(1) Diese AGB gelten für den Discord-Bot VectoBeat, das Panel unter ${PANEL_HOST}, die Programmierschnittstellen, das Forum und den Blog (zusammen „Dienst“).`),
          p(`(2) Anbieter ist ${providerLine("de")}, Telefon ${CONSUMER_CONTRACT_PHONE}, E-Mail ${supportMail} („wir“). Weitere Angaben stehen im [Impressum](/imprint).`),
          p("(3) Der Dienst richtet sich an Verbraucher und Unternehmer. Verbraucher ist jede natürliche Person, die den Vertrag überwiegend weder für gewerbliche noch für selbständige berufliche Zwecke schließt (§ 13 BGB). Regeln nur für Unternehmer sind als solche gekennzeichnet."),
          p("(4) Abweichende Bedingungen des Kunden gelten nicht. Daneben gelten die Bedingungen von Discord, auf dessen Plattform der Bot läuft."),
        ],
      },
      {
        id: "leistungen",
        title: "§ 2 Leistungen",
        blocks: [
          p("(1) Der Bot spielt in Discord-Sprachkanälen Audio ab, das unser Audioserver aus öffentlich zugänglichen Quellen Dritter abruft. Dazu kommen Warteschlangen, Playlists und Server-Einstellungen. Im Panel verwalten Sie Konto, Server-Einstellungen und bezahlte Pläne."),
          p("(2) Der Grundumfang ist kostenlos. Bezahlte Pläne erweitern ihn. Den Umfang beschreibt die [Preisseite](/pricing) zum Zeitpunkt der Bestellung."),
          p("(3) Welche Titel abrufbar sind, bestimmen die Quellen Dritter. Wir sagen nicht zu, dass ein bestimmter Titel oder eine bestimmte Quelle verfügbar ist oder bleibt. Rechte an Musik räumen wir nicht ein."),
        ],
      },
      {
        id: "alter",
        title: "§ 3 Mindestalter",
        blocks: [
          p("(1) Den kostenlosen Plan dürfen Sie ab 16 Jahren nutzen, sofern Sie auch das von Discord für Ihr Land verlangte Mindestalter erreicht haben."),
          p("(2) Bezahlte Pläne können nur Personen ab 18 Jahren bestellen. Vor der Bestellung bestätigen Sie, dass Sie mindestens 18 Jahre alt sind."),
        ],
      },
      {
        id: "vertragsschluss",
        title: "§ 4 Vertragsschluss",
        blocks: [
          p("(1) Für die kostenlose Nutzung kommt der Vertrag zustande, wenn Sie den Bot in einen Server einladen oder sich im Panel anmelden."),
          p(
            "(2) Bezahlte Pläne bestellen Sie so: Plan und Abrechnungsrhythmus auf der Preisseite wählen, bestätigen, dass Sie mindestens 18 Jahre alt sind, verlangen, dass wir vor Ablauf der Widerrufsfrist beginnen, mit Discord anmelden, Server auswählen, auf „Zahlungspflichtig abonnieren“ klicken und auf der Bestellseite unseres Zahlungsdienstleisters Stripe Zahlungsart und Rechnungsdaten angeben. Direkt über der Schaltfläche „Abonnieren“ der Stripe-Bestellseite steht, dass Sie damit zahlungspflichtig bestellen. Bis zum letzten Schritt können Sie alle Eingaben prüfen und ändern oder den Vorgang abbrechen. Mit dem Klick auf „Abonnieren“ auf der Bestellseite von Stripe geben Sie ein verbindliches Angebot ab.",
          ),
          p(
            "(3) Der Vertrag kommt zustande, wenn die Bestätigungsseite erscheint. Direkt danach erhalten Sie eine Vertragsbestätigung per E-Mail mit den Bestelldaten; diese AGB und die Widerrufsbelehrung mit Muster-Widerrufsformular liegen ihr als Textdateien in der Fassung bei, die bei Ihrer Bestellung galt.",
          ),
          p("(4) Vertragssprachen sind Deutsch und Englisch. Beide Fassungen sind verbindlich. Weichen sie voneinander ab, gilt die für Sie günstigere."),
          p("(5) Wir speichern den Vertragstext: Ihre Bestelldaten liegen bei uns und bei Stripe. Plan, Preis und Laufzeit sehen Sie im Konto und im Kundenportal von Stripe, Rechnungen ebenfalls dort. Die AGB in der Fassung bei Vertragsschluss stellen wir im Konto nicht zum Abruf bereit; Sie erhalten sie mit der Bestätigung per E-Mail (Abs. 3). Speichern oder drucken Sie diese AGB bitte bei der Bestellung."),
        ],
      },
      {
        id: "preise",
        title: "§ 5 Preise und Zahlung",
        blocks: [
          p(`(1) Es gelten die Preise auf der Preisseite zum Zeitpunkt der Bestellung. ${OPEN.priceTaxDe}`),
          p("(2) Das Entgelt ist im Voraus für den jeweiligen Abrechnungszeitraum (Monat oder Jahr) fällig und wird über Stripe eingezogen. Die verfügbaren Zahlungsarten zeigt die Bestellseite."),
          p("(3) Wechseln Sie den Plan im Konto, zeigt Ihnen das Kundenportal von Stripe vor der Bestätigung den neuen Preis und ab wann er gilt."),
          p("(4) Rechnungen erhalten Sie elektronisch."),
        ],
      },
      {
        id: "verfuegbarkeit",
        title: "§ 6 Verfügbarkeit und Support",
        blocks: [
          p("(1) Wir beheben Störungen so schnell wie möglich. Eine bestimmte Verfügbarkeit sagen wir nicht zu. Ausfälle bei Discord oder bei Quellen Dritter liegen außerhalb unseres Einflusses. Ihre gesetzlichen Rechte bei Mängeln (§ 13) bleiben unberührt."),
          p("(2) Für Wartung kann der Dienst kurz unterbrochen sein. Längere geplante Wartungen kündigen wir vorher in unserem Discord-Server an."),
          p(`(3) Support erhalten Sie über den [Support-Desk](/support-desk), das [Kontaktformular](/contact) und per E-Mail an ${supportMail}. Wir antworten in der Regel binnen 2 Werktagen. Anfragen zu bezahlten Plänen beantworten wir zuerst.`),
        ],
      },
      {
        id: "laufzeit",
        title: "§ 7 Laufzeit und Kündigung",
        blocks: [
          p("(1) Die kostenlose Nutzung können beide Seiten jederzeit beenden, Sie zum Beispiel, indem Sie den Bot aus dem Server entfernen und die Löschung Ihres Kontos verlangen."),
          p("(2) Monatliche Pläne laufen einen Monat und verlängern sich jeweils um einen Monat, wenn Sie nicht bis zum Ende des laufenden Monats kündigen."),
          p(
            "(3) Jährliche Pläne laufen zunächst zwölf Monate. Kündigen Sie nicht bis zum Ende dieser Laufzeit, läuft der Vertrag auf unbestimmte Zeit weiter und ist dann jederzeit mit einer Frist von einem Monat kündbar. Ab dann rechnen wir monatlich zum monatlichen Preis des Plans ab, der Plan läuft also monatlich weiter. Im Voraus gezahltes Entgelt für die Zeit nach dem Vertragsende erstatten wir anteilig.",
          ),
          p(
            `(4) Sie können über die Schaltfläche „Verträge hier kündigen“ unten auf jeder Seite kündigen ([vectobeat.uplytech.de/vertraege-kuendigen](/vertraege-kuendigen)), auch ohne Anmeldung, außerdem im Konto über das Kundenportal von Stripe oder per E-Mail an ${supportMail}. Nach dem Absenden über die Schaltfläche zeigen wir Ihnen die Kündigung mit Inhalt, Datum und Uhrzeit des Eingangs zum Speichern oder Drucken an. Nötig ist nur die E-Mail-Adresse. Wir bestätigen den Eingang sofort per E-Mail an diese Adresse. Gehört die Adresse zu einem Kundenkonto oder Abo bei uns, enthält die E-Mail einen Link, der 7 Tage gilt: Bestätigen Sie damit die Kündigung, beenden wir laufende Abos, die zu dieser E-Mail-Adresse gehören, automatisch zum Ende der Laufzeit und teilen Ihnen das Enddatum mit. Die Kündigung ist auch ohne diesen Klick mit dem Absenden eingegangen; dann ordnen wir sie selbst Ihrem Vertrag zu und bestätigen Ihnen den Zeitpunkt, zu dem der Vertrag endet.`,
          ),
          p("(5) Das Recht zur außerordentlichen Kündigung aus wichtigem Grund bleibt unberührt."),
        ],
      },
      {
        id: "widerruf",
        title: "§ 8 Widerrufsrecht",
        blocks: [p("Verbrauchern steht ein Widerrufsrecht nach der [Widerrufsbelehrung](/widerrufsbelehrung) zu.")],
      },
]
