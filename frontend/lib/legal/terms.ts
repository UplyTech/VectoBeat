import { CONSUMER_CONTRACT_PHONE, LEGAL_UPDATED, OPEN, PANEL_HOST, PRIVACY_EMAIL, SUPPORT_EMAIL, mailLink, providerLine } from "./company"
import { p, type LegalDocumentSet } from "./types"

const supportMail = mailLink(SUPPORT_EMAIL)
const privacyMail = mailLink(PRIVACY_EMAIL)

/**
 * Replaces the former Terms, EULA and SLA pages (issue #55). The anchors
 * `nutzungsrechte` and `verfuegbarkeit` are the targets of the /eula and
 * /sla redirects in next.config.mjs.
 */
export const terms: LegalDocumentSet = {
  de: {
    title: "Allgemeine Geschäftsbedingungen",
    lead: "für den Discord-Bot VectoBeat und das Panel",
    updated: LEGAL_UPDATED,
    sections: [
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
      {
        id: "unterstuetzen",
        title: "§ 9 Freiwillige Unterstützung",
        blocks: [
          p("Über „Unterstützen“ können Sie VectoBeat mit einem frei gewählten Betrag unterstützen. Die Zahlung ist freiwillig, Sie erhalten dafür keine Leistung und keinen Plan. Eine Spendenquittung (Zuwendungsbestätigung) stellen wir nicht aus."),
        ],
      },
      {
        id: "pflichten",
        title: "§ 10 Pflichten der Nutzer",
        blocks: [
          p("(1) Sie nutzen den Dienst nur im Rahmen der Gesetze und der Bedingungen von Discord. Für Inhalte, die Sie über den Bot abspielen und in Ihren Servern zugänglich machen, sind Sie verantwortlich, besonders im Hinblick auf Urheberrechte."),
          p("(2) Untersagt sind insbesondere: technische Grenzen oder Schutzmaßnahmen umgehen, den Betrieb durch automatisierte Massenabfragen stören, Sicherheitstests ohne unsere schriftliche Zustimmung, den Dienst weiterverkaufen und rechtswidrige Inhalte verbreiten."),
          p("(3) Halten Sie Ihre Zugangsdaten geheim und informieren Sie uns, wenn Sie einen Missbrauch Ihres Kontos bemerken."),
          p("(4) Nehmen Dritte uns wegen einer von Ihnen zu vertretenden Rechtsverletzung in Anspruch, stellen Sie uns von diesen Ansprüchen einschließlich angemessener Kosten der Rechtsverteidigung frei."),
        ],
      },
      {
        id: "inhalte",
        title: "§ 11 Inhalte im Forum und in Kommentaren, Moderation",
        blocks: [
          p("(1) Für eigene Beiträge sind Sie verantwortlich. Sie räumen uns das einfache, unentgeltliche Recht ein, Ihre Beiträge im Dienst zu veröffentlichen, solange sie online sind."),
          p("(2) Unzulässig sind rechtswidrige Inhalte, Beleidigungen, Belästigung, Spam, Werbung ohne unsere Zustimmung und das Veröffentlichen personenbezogener Daten anderer."),
          p(`(3) Rechtswidrige Inhalte kann jeder an ${privacyMail} melden. Wir prüfen Meldungen sorgfältig und objektiv und teilen der meldenden Person unsere Entscheidung mit.`),
          p(
            `(4) Bei Verstößen können wir Beiträge ausblenden oder löschen, Funktionen einschränken oder Konten sperren (§ 15). Wir berücksichtigen Schwere, Häufigkeit und die Grundrechte der Beteiligten. Eine Maßnahme teilen wir Ihnen mit Begründung mit. Sie können über ${privacyMail} widersprechen; wir prüfen die Entscheidung dann erneut. Der Rechtsweg bleibt offen.`,
          ),
        ],
      },
      {
        id: "nutzungsrechte",
        title: "§ 12 Nutzungsrechte und Open Source",
        blocks: [
          p("(1) Für die Dauer des Vertrags dürfen Sie den Dienst bestimmungsgemäß nutzen. Dieses Recht ist einfach und nicht übertragbar."),
          p("(2) Der Quellcode von VectoBeat steht unter der Apache License 2.0. Für den Code gelten die Rechte aus dieser Lizenz; diese AGB schränken sie nicht ein. Die Namen und Logos „VectoBeat“ und „UplyTech“ erfasst die Lizenz nicht."),
          p("(3) Programmierschnittstellen dürfen Sie für Ihre eigenen Server und Anwendungen nutzen, soweit Ihr Plan sie enthält. API-Schlüssel halten Sie geheim."),
          p("(4) Vorschläge, die Sie uns über GitHub, das Forum oder den Support schicken, dürfen wir unentgeltlich für die Weiterentwicklung verwenden. Code-Beiträge auf GitHub stehen unter der Apache License 2.0."),
        ],
      },
      {
        id: "gewaehrleistung",
        title: "§ 13 Gewährleistung und Aktualisierungen",
        blocks: [
          p("(1) Es gelten die gesetzlichen Mängelrechte, für Verbraucher insbesondere die §§ 327 ff. BGB."),
          p("(2) Wir stellen die Aktualisierungen bereit, die für den vertragsgemäßen Zustand nötig sind, einschließlich Sicherheitsaktualisierungen. Da der Dienst auf unseren Servern läuft, spielen wir sie selbst ein."),
          p("(3) Mängel melden Sie bitte über den Support-Desk oder per E-Mail."),
        ],
      },
      {
        id: "aenderungen-dienst",
        title: "§ 14 Änderungen des Dienstes",
        blocks: [
          p("(1) Wir dürfen den Dienst aus triftigem Grund ändern, insbesondere wegen neuer technischer Anforderungen oder Schnittstellen von Discord oder der Quellen, aus Sicherheitsgründen, wegen geänderter Rechtslage oder zur Weiterentwicklung. Verbrauchern entstehen dadurch keine zusätzlichen Kosten. Über Änderungen informieren wir klar und verständlich."),
          p("(2) Beeinträchtigt eine Änderung Ihren Zugang zu einem bezahlten Plan oder dessen Nutzung mehr als unerheblich, informieren wir Sie mindestens 30 Tage vorher per E-Mail über Merkmale und Zeitpunkt der Änderung und über Ihre Rechte. Sie können den Vertrag dann innerhalb von 30 Tagen nach Zugang der Information oder nach der Änderung, je nachdem, was später eintritt, unentgeltlich beenden. Bereits gezahltes Entgelt für die Zeit danach erstatten wir anteilig."),
        ],
      },
      {
        id: "sperrung",
        title: "§ 15 Sperrung",
        blocks: [
          p("(1) Wir können Ihren Zugang ganz oder teilweise sperren, wenn konkrete Anhaltspunkte für einen erheblichen Verstoß gegen § 10 oder § 11, eine Gefährdung der Sicherheit des Dienstes oder ein Zahlungsverzug von mehr als 14 Tagen nach Mahnung bestehen. Wir wählen die mildeste geeignete Maßnahme."),
          p("(2) Über die Sperrung informieren wir Sie mit Begründung, soweit das die Sicherheit nicht gefährdet. Entfällt der Grund, heben wir die Sperre auf."),
        ],
      },
      {
        id: "haftung",
        title: "§ 16 Haftung",
        blocks: [
          p("(1) Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit, nach dem Produkthaftungsgesetz und soweit wir eine Garantie übernommen haben."),
          p("(2) Bei leichter Fahrlässigkeit haften wir nur bei Verletzung einer wesentlichen Vertragspflicht, also einer Pflicht, deren Erfüllung die ordnungsgemäße Durchführung des Vertrags erst ermöglicht und auf deren Einhaltung Sie regelmäßig vertrauen dürfen. Dann ist die Haftung auf den bei Vertragsschluss vorhersehbaren, vertragstypischen Schaden begrenzt."),
          p("(3) Im Übrigen ist die Haftung ausgeschlossen. Die Beschränkungen gelten auch für unsere Erfüllungsgehilfen."),
        ],
      },
      {
        id: "datenschutz",
        title: "§ 17 Datenschutz",
        blocks: [p("Wie wir personenbezogene Daten verarbeiten, steht in der [Datenschutzerklärung](/privacy).")],
      },
      {
        id: "aenderungen-agb",
        title: "§ 18 Änderungen dieser AGB",
        blocks: [
          p("(1) Änderungen dieser AGB für bestehende bezahlte Verträge teilen wir Ihnen mindestens sechs Wochen vor ihrem Wirksamwerden per E-Mail mit. Sie werden nur wirksam, wenn Sie zustimmen. Stimmen Sie nicht zu, läuft der Vertrag zu den bisherigen Bedingungen weiter; beide Seiten können ihn dann nach § 7 ordentlich kündigen."),
          p("(2) Für die kostenlose Nutzung gilt die jeweils veröffentlichte Fassung ab dem Zeitpunkt, zu dem Sie den Dienst nach der Änderung weiter nutzen. Auf wesentliche Änderungen weisen wir im Panel hin."),
        ],
      },
      {
        id: "streitbeilegung",
        title: "§ 19 Streitbeilegung",
        blocks: [p("Wir sind weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.")],
      },
      {
        id: "schluss",
        title: "§ 20 Schlussbestimmungen",
        blocks: [
          p("(1) Es gilt deutsches Recht unter Ausschluss des UN-Kaufrechts. Bei Verbrauchern gilt diese Rechtswahl nur, soweit ihnen dadurch nicht der Schutz zwingender Vorschriften des Staates entzogen wird, in dem sie ihren gewöhnlichen Aufenthalt haben."),
          p("(2) Nur für Unternehmer: Sind Sie Kaufmann, juristische Person des öffentlichen Rechts oder öffentlich-rechtliches Sondervermögen, ist Gerichtsstand für alle Streitigkeiten unser Sitz. Für Verbraucher gelten die gesetzlichen Gerichtsstände."),
          p("(3) Ist eine Bestimmung unwirksam, bleiben die übrigen wirksam. An die Stelle der unwirksamen tritt die gesetzliche Regelung."),
        ],
      },
    ],
  },
  en: {
    title: "Terms and conditions",
    lead: "for the VectoBeat Discord bot and panel",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "geltung",
        title: "§ 1 Scope and provider",
        blocks: [
          p(`(1) These terms apply to the VectoBeat Discord bot, the panel at ${PANEL_HOST}, the APIs, the forum and the blog (together the "service").`),
          p(`(2) The provider is ${providerLine("en")}, phone ${CONSUMER_CONTRACT_PHONE}, email ${supportMail} ("we"). Further details are in the [legal notice](/imprint?lang=en).`),
          p("(3) The service is aimed at consumers and businesses. A consumer is any natural person who concludes the contract for purposes that are predominantly neither commercial nor self-employed professional (Section 13 BGB). Rules that apply only to businesses are marked as such."),
          p("(4) Deviating terms of the customer do not apply. Discord's terms also apply, as the bot runs on its platform."),
        ],
      },
      {
        id: "leistungen",
        title: "§ 2 Services",
        blocks: [
          p("(1) The bot plays audio in Discord voice channels that our audio server fetches from publicly accessible third-party sources, plus queues, playlists and server settings. In the panel you manage your account, server settings and paid plans."),
          p("(2) The basic scope is free. Paid plans extend it. The scope is described on the [pricing page](/pricing) at the time of the order."),
          p("(3) Which tracks are available is decided by the third-party sources. We do not promise that a specific track or source is or stays available. We grant no rights to music."),
        ],
      },
      {
        id: "alter",
        title: "§ 3 Minimum age",
        blocks: [
          p("(1) You may use the free plan from the age of 16, provided you have also reached the minimum age Discord requires in your country."),
          p("(2) Only persons aged 18 or over can order paid plans. Before ordering you confirm that you are at least 18 years old."),
        ],
      },
      {
        id: "vertragsschluss",
        title: "§ 4 Conclusion of contract",
        blocks: [
          p("(1) For free use, the contract is concluded when you invite the bot to a server or sign in to the panel."),
          p(
            "(2) You order paid plans as follows: choose plan and billing cycle on the pricing page, confirm that you are at least 18 years old, request that we start before the withdrawal period ends, sign in with Discord, select a server, click \"Subscribe with obligation to pay\" and enter payment method and billing details on the order page of our payment provider Stripe. Right above the \"Subscribe\" button of the Stripe order page it says that clicking it places an order with obligation to pay. Up to the last step you can review and change all entries or cancel. By clicking \"Subscribe\" on Stripe's order page you make a binding offer.",
          ),
          p(
            "(3) The contract is concluded when the confirmation page appears. Right after that you receive a contract confirmation by email with the order details; these terms and the withdrawal notice with the model withdrawal form are attached as text files in the version valid at the time of your order.",
          ),
          p("(4) The contract languages are German and English. Both versions are binding. If they differ, the one that is more favourable to you applies."),
          p("(5) We store the contract text: your order details are kept by us and by Stripe. You can see plan, price and term in your account and in the Stripe customer portal, invoices there as well. We do not provide the terms in the version valid at conclusion of the contract for retrieval in the account; you receive them with the confirmation by email (para. 3). Please save or print these terms when you order."),
        ],
      },
      {
        id: "preise",
        title: "§ 5 Prices and payment",
        blocks: [
          p(`(1) The prices on the pricing page at the time of the order apply. ${OPEN.priceTaxEn}`),
          p("(2) The fee is due in advance for each billing period (month or year) and is collected via Stripe. The order page shows the available payment methods."),
          p("(3) If you change your plan in your account, Stripe's customer portal shows the new price and when it applies before you confirm."),
          p("(4) You receive invoices electronically."),
        ],
      },
      {
        id: "verfuegbarkeit",
        title: "§ 6 Availability and support",
        blocks: [
          p("(1) We fix faults as quickly as possible. We do not promise a specific availability. Outages at Discord or third-party sources are beyond our control. Your statutory rights in case of defects (§ 13) remain unaffected."),
          p("(2) The service may be interrupted briefly for maintenance. We announce longer planned maintenance in advance on our Discord server."),
          p(`(3) Support is available via the [support desk](/support-desk), the [contact form](/contact) and by email to ${supportMail}. We usually reply within 2 working days. Requests about paid plans are answered first.`),
        ],
      },
      {
        id: "laufzeit",
        title: "§ 7 Term and cancellation",
        blocks: [
          p("(1) Either side can end free use at any time, you for example by removing the bot from the server and asking us to delete your account."),
          p("(2) Monthly plans run for one month and renew for one month at a time unless you cancel by the end of the current month."),
          p(
            "(3) Yearly plans initially run for twelve months. If you do not cancel by the end of that term, the contract continues for an indefinite period and can then be cancelled at any time with one month's notice. From then on the plan is billed monthly at its monthly price. We refund fees paid in advance for the time after the contract ends on a pro-rata basis.",
          ),
          p(
            `(4) You can cancel with the button "Cancel contracts here" at the bottom of every page ([vectobeat.uplytech.de/vertraege-kuendigen](/vertraege-kuendigen?lang=en)), also without signing in, and in your account via Stripe's customer portal or by email to ${supportMail}. After you send a cancellation with the button, we show it with its content and the date and time of receipt so you can save or print it. Only the email address is required. We confirm receipt by email to that address right away. If the address belongs to a customer account or subscription with us, the email contains a link valid for 7 days: if you confirm the cancellation with it, we end running subscriptions that belong to this email address automatically at the end of the term and tell you the end date. The cancellation has been received when you sent it, also without this click; we then match it to your contract ourselves and confirm the date on which the contract ends.`,
          ),
          p("(5) The right to terminate for good cause remains unaffected."),
        ],
      },
      {
        id: "widerruf",
        title: "§ 8 Right of withdrawal",
        blocks: [p("Consumers have a right of withdrawal as set out in the [withdrawal notice](/widerrufsbelehrung?lang=en).")],
      },
      {
        id: "unterstuetzen",
        title: "§ 9 Voluntary support",
        blocks: [
          p("Via \"Support us\" you can support VectoBeat with an amount of your choice. The payment is voluntary; you receive no service and no plan for it. We do not issue donation receipts."),
        ],
      },
      {
        id: "pflichten",
        title: "§ 10 User obligations",
        blocks: [
          p("(1) You use the service only within the law and Discord's terms. You are responsible for content you play through the bot and make available on your servers, especially with regard to copyright."),
          p("(2) Prohibited in particular: circumventing technical limits or protective measures, disrupting operation through automated mass requests, security testing without our written consent, reselling the service and spreading illegal content."),
          p("(3) Keep your access data secret and tell us if you notice misuse of your account."),
          p("(4) If third parties make claims against us because of an infringement you are responsible for, you indemnify us against these claims including reasonable legal defence costs."),
        ],
      },
      {
        id: "inhalte",
        title: "§ 11 Forum and comment content, moderation",
        blocks: [
          p("(1) You are responsible for your own posts. You grant us the simple, free right to publish your posts in the service while they are online."),
          p("(2) Illegal content, insults, harassment, spam, advertising without our consent and publishing other people's personal data are not allowed."),
          p(`(3) Anyone can report illegal content to ${privacyMail}. We review reports diligently and objectively and tell the reporting person our decision.`),
          p(
            `(4) In case of violations we may hide or delete posts, restrict features or suspend accounts (§ 15). We take severity, frequency and the fundamental rights of those involved into account. We tell you about a measure with reasons. You can object via ${privacyMail}; we will then review the decision again. Recourse to the courts remains open.`,
          ),
        ],
      },
      {
        id: "nutzungsrechte",
        title: "§ 12 Rights of use and open source",
        blocks: [
          p("(1) For the term of the contract you may use the service as intended. This right is simple and non-transferable."),
          p("(2) The VectoBeat source code is licensed under the Apache License 2.0. The rights under that licence apply to the code; these terms do not restrict them. The licence does not cover the names and logos \"VectoBeat\" and \"UplyTech\"."),
          p("(3) You may use the APIs for your own servers and applications as far as your plan includes them. Keep API keys secret."),
          p("(4) We may use suggestions you send us via GitHub, the forum or support free of charge to improve the service. Code contributions on GitHub are licensed under the Apache License 2.0."),
        ],
      },
      {
        id: "gewaehrleistung",
        title: "§ 13 Warranty and updates",
        blocks: [
          p("(1) The statutory rights in case of defects apply, for consumers in particular Sections 327 et seq. BGB."),
          p("(2) We provide the updates needed to keep the service in conformity with the contract, including security updates. As the service runs on our servers, we install them ourselves."),
          p("(3) Please report defects via the support desk or by email."),
        ],
      },
      {
        id: "aenderungen-dienst",
        title: "§ 14 Changes to the service",
        blocks: [
          p("(1) We may change the service for a valid reason, in particular new technical requirements or interfaces of Discord or the sources, security, changes in the law or further development. Consumers incur no additional costs as a result. We inform you about changes clearly and comprehensibly."),
          p("(2) If a change affects your access to or use of a paid plan more than insignificantly, we inform you by email at least 30 days in advance about the features and timing of the change and about your rights. You can then end the contract free of charge within 30 days of receiving the information or of the change, whichever is later. We refund fees already paid for the time after that on a pro-rata basis."),
        ],
      },
      {
        id: "sperrung",
        title: "§ 15 Suspension",
        blocks: [
          p("(1) We may suspend your access fully or partly if there are concrete indications of a serious breach of § 10 or § 11, a threat to the security of the service or a payment delay of more than 14 days after a reminder. We choose the mildest suitable measure."),
          p("(2) We inform you about the suspension with reasons, as far as this does not endanger security. We lift the suspension once the reason no longer applies."),
        ],
      },
      {
        id: "haftung",
        title: "§ 16 Liability",
        blocks: [
          p("(1) We are liable without limitation for intent and gross negligence, for injury to life, body or health, under the Product Liability Act and where we have given a guarantee."),
          p("(2) For slight negligence we are liable only for breach of an essential contractual obligation, meaning an obligation whose fulfilment makes proper performance of the contract possible in the first place and on whose fulfilment you may regularly rely. In that case liability is limited to the damage foreseeable and typical for the contract at the time it was concluded."),
          p("(3) Otherwise liability is excluded. The limitations also apply to our vicarious agents."),
        ],
      },
      {
        id: "datenschutz",
        title: "§ 17 Data protection",
        blocks: [p("How we process personal data is described in the [privacy policy](/privacy?lang=en).")],
      },
      {
        id: "aenderungen-agb",
        title: "§ 18 Changes to these terms",
        blocks: [
          p("(1) We notify you by email of changes to these terms for existing paid contracts at least six weeks before they take effect. They only take effect if you agree. If you do not agree, the contract continues on the previous terms; either side may then cancel it in the ordinary way under § 7."),
          p("(2) For free use, the version published at the time applies from the moment you continue to use the service after the change. We point out significant changes in the panel."),
        ],
      },
      {
        id: "streitbeilegung",
        title: "§ 19 Dispute resolution",
        blocks: [p("We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.")],
      },
      {
        id: "schluss",
        title: "§ 20 Final provisions",
        blocks: [
          p("(1) German law applies, excluding the UN Convention on Contracts for the International Sale of Goods. For consumers this choice of law applies only insofar as it does not deprive them of the protection of mandatory provisions of the state in which they have their habitual residence."),
          p("(2) For businesses only: if you are a merchant, a legal entity under public law or a special fund under public law, the place of jurisdiction for all disputes is our registered place of business. For consumers the statutory places of jurisdiction apply."),
          p("(3) If a provision is invalid, the remaining provisions stay valid. The statutory provision replaces the invalid one."),
        ],
      },
    ],
  },
}

export const TERMS_ANCHORS = { rightsOfUse: "nutzungsrechte", availability: "verfuegbarkeit" } as const
