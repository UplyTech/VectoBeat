import { CONSUMER_CONTRACT_PHONE, LEGAL_UPDATED, PROVIDER, SUPPORT_EMAIL, mailLink } from "./company"
import { p, ul, type LegalDocumentSet } from "./types"

// Annex 1, note 2: name, address, phone number and email in the notice.
const addressDe = `${PROVIDER.name}, ${PROVIDER.tradeName}, ${PROVIDER.street}, ${PROVIDER.postalCity}, ${PROVIDER.countryDe}, Telefon: ${CONSUMER_CONTRACT_PHONE}, E-Mail: ${mailLink(SUPPORT_EMAIL)}`
const addressEn = `${PROVIDER.name}, ${PROVIDER.tradeName}, ${PROVIDER.street}, ${PROVIDER.postalCity}, ${PROVIDER.countryEn}, phone: ${CONSUMER_CONTRACT_PHONE}, email: ${mailLink(SUPPORT_EMAIL)}`
// Annex 2 (model form): name, address and, where applicable, email; no phone.
const formAddressDe = `${PROVIDER.name}, ${PROVIDER.tradeName}, ${PROVIDER.street}, ${PROVIDER.postalCity}, ${PROVIDER.countryDe}, E-Mail: ${mailLink(SUPPORT_EMAIL)}`
const formAddressEn = `${PROVIDER.name}, ${PROVIDER.tradeName}, ${PROVIDER.street}, ${PROVIDER.postalCity}, ${PROVIDER.countryEn}, email: ${mailLink(SUPPORT_EMAIL)}`

/**
 * Statutory model (Annex 1 to Art. 246a § 1(2) sentence 2 EGBGB, services).
 * Keep the German wording unchanged; only the unchanged model carries the
 * statutory presumption of correctness. The paragraph about the withdrawal
 * function (§ 356a BGB, in force since 19.06.2026) stays open until the
 * function exists and the official wording has been checked.
 */
export const withdrawal: LegalDocumentSet = {
  de: {
    title: "Widerrufsbelehrung",
    lead: "für Verbraucher bei bezahlten Plänen",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "widerrufsrecht",
        title: "Widerrufsrecht",
        blocks: [
          p("Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen."),
          p("Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses."),
          p(
            `Um Ihr Widerrufsrecht auszuüben, müssen Sie uns (${addressDe}) mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.`,
          ),
          p("[[OFFEN: Absatz zur Widerrufsfunktion nach § 356a BGB im amtlichen Wortlaut einfügen, sobald die Funktion „Vertrag widerrufen“ technisch umgesetzt ist]]"),
          p("Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden."),
        ],
      },
      {
        id: "folgen",
        title: "Folgen des Widerrufs",
        blocks: [
          p(
            "Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.",
          ),
          p(
            "Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.",
          ),
          p("Ende der Widerrufsbelehrung"),
        ],
      },
      {
        id: "formular",
        title: "Muster-Widerrufsformular",
        blocks: [
          p("(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)"),
          p(`An: ${formAddressDe}`),
          p("Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung (*)"),
          ul(
            "Bestellt am (*)/erhalten am (*)",
            "Name des/der Verbraucher(s)",
            "Anschrift des/der Verbraucher(s)",
            "Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)",
            "Datum",
          ),
          p("(*) Unzutreffendes streichen."),
        ],
      },
    ],
  },
  en: {
    title: "Withdrawal notice",
    lead: "for consumers ordering paid plans. Translation; the German version prevails.",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "widerrufsrecht",
        title: "Right of withdrawal",
        blocks: [
          p("You have the right to withdraw from this contract within fourteen days without giving any reason."),
          p("The withdrawal period is fourteen days from the day the contract is concluded."),
          p(
            `To exercise your right of withdrawal, you must inform us (${addressEn}) of your decision to withdraw from this contract by an unequivocal statement (e.g. a letter sent by post or an email). You may use the attached model withdrawal form, but it is not obligatory.`,
          ),
          p("[[OFFEN: insert the paragraph on the withdrawal function under Section 356a BGB in the official wording once the \"withdraw from contract\" function exists]]"),
          p("To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of the right of withdrawal before the withdrawal period has expired."),
        ],
      },
      {
        id: "folgen",
        title: "Effects of withdrawal",
        blocks: [
          p(
            "If you withdraw from this contract, we shall reimburse all payments received from you without undue delay and in any event not later than fourteen days from the day on which we are informed of your decision to withdraw from this contract. We will carry out such reimbursement using the same means of payment as you used for the initial transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of such reimbursement.",
          ),
          p(
            "If you requested the services to begin during the withdrawal period, you shall pay us an amount which is in proportion to what has been provided until you have communicated your withdrawal from this contract to us, in comparison with the full coverage of the contract.",
          ),
          p("End of withdrawal notice"),
        ],
      },
      {
        id: "formular",
        title: "Model withdrawal form",
        blocks: [
          p("(Complete and return this form only if you wish to withdraw from the contract.)"),
          p(`To: ${formAddressEn}`),
          p("I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract for the provision of the following service (*)"),
          ul(
            "Ordered on (*)/received on (*)",
            "Name of consumer(s)",
            "Address of consumer(s)",
            "Signature of consumer(s) (only if this form is notified on paper)",
            "Date",
          ),
          p("(*) Delete as appropriate."),
        ],
      },
    ],
  },
}
