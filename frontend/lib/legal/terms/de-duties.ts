/** Duties, content, liability and the end. */
import { p, type LegalSection } from "../types"
import { privacyMail } from "./shared"

export const DE_DUTIES: LegalSection[] = [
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
        title: "§ 12 Nutzungsrechte und Quellcode",
        blocks: [
          p("(1) Für die Dauer des Vertrags dürfen Sie den Dienst bestimmungsgemäß nutzen. Dieses Recht ist einfach und nicht übertragbar."),
          p("(2) Der Quellcode von VectoBeat ist öffentlich einsehbar und steht unter der Elastic License 2.0. Der öffentliche Betrieb einer Kopie braucht eine gesonderte Lizenz von UplyTech. Fassungen, die vor dieser Umstellung im Januar 2027 veröffentlicht wurden, stehen weiterhin unter der Apache License 2.0. Für den Code gelten die Rechte aus diesen Lizenzen; diese AGB schränken sie nicht ein. Die Namen und Logos „VectoBeat“ und „UplyTech“ erfassen die Lizenzen nicht."),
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
]
