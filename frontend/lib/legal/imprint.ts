import { COMPANY_WEBSITE, COMPANY_WEBSITE_LABEL, LEGAL_UPDATED, OPEN, PRIVACY_EMAIL, PROVIDER, SUPPORT_EMAIL, mailLink } from "./company"
import { vatLine } from "../uplytech/company"
import { p, type LegalDocumentSet } from "./types"

export const imprint: LegalDocumentSet = {
  de: {
    title: "Impressum",
    lead: "Angaben nach § 5 Digitale-Dienste-Gesetz (DDG)",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "anbieter",
        title: "Anbieter",
        blocks: [
          p(`${PROVIDER.name}\n${PROVIDER.tradeName}\n${PROVIDER.street}\n${PROVIDER.postalCity}\n${PROVIDER.countryDe}`),
          p(`VectoBeat ist ein Projekt von UplyTech: [${COMPANY_WEBSITE_LABEL}](${COMPANY_WEBSITE})`),
        ],
      },
      {
        id: "kontakt",
        title: "Kontakt",
        blocks: [
          p(`Support: ${mailLink(SUPPORT_EMAIL)}`),
          p(`Datenschutz und Recht: ${mailLink(PRIVACY_EMAIL)}`),
          p("Kontaktformular: [vectobeat.uplytech.de/contact](/contact)"),
        ],
      },
      {
        id: "umsatzsteuer",
        title: "Umsatzsteuer",
        // Asked each time, because UplyTech can fill in what is still open here.
        get blocks() {
          return [p(vatLine(OPEN.vatDe, "de"))]
        },
      },
      {
        id: "redaktion",
        title: "Verantwortlich für redaktionelle Inhalte",
        blocks: [p(`Verantwortlich nach § 18 Abs. 2 Medienstaatsvertrag für Blog und Changelog: ${PROVIDER.name}, Anschrift wie oben.`)],
      },
      {
        id: "dsa",
        title: "Kontaktstelle nach dem Digital Services Act",
        blocks: [
          p(
            `Zentrale Kontaktstelle für Behörden, die EU-Kommission und das Europäische Gremium für digitale Dienste (Art. 11 DSA) sowie für Nutzerinnen und Nutzer (Art. 12 DSA): ${mailLink(PRIVACY_EMAIL)}. Sprachen: Deutsch, Englisch.`,
          ),
          p(
            `Rechtswidrige Inhalte im Forum oder in Kommentaren melden Sie bitte an ${mailLink(PRIVACY_EMAIL)}, mit dem Link zum Beitrag und einer kurzen Begründung. Wir prüfen jede Meldung und antworten Ihnen.`,
          ),
        ],
      },
      {
        id: "streitbeilegung",
        title: "Verbraucherstreitbeilegung",
        blocks: [p("Wir sind weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.")],
      },
      {
        id: "marken",
        title: "Marken",
        blocks: [p("Discord ist eine Marke von Discord Inc. VectoBeat steht in keiner Verbindung zu Discord Inc. und wird von Discord weder unterstützt noch geprüft.")],
      },
    ],
  },
  en: {
    title: "Legal notice",
    lead: "Information under Section 5 of the German Digital Services Act (DDG)",
    updated: LEGAL_UPDATED,
    sections: [
      {
        id: "anbieter",
        title: "Provider",
        blocks: [
          p(`${PROVIDER.name}\n${PROVIDER.tradeName}\n${PROVIDER.street}\n${PROVIDER.postalCity}\n${PROVIDER.countryEn}`),
          p(`VectoBeat is a project of UplyTech: [${COMPANY_WEBSITE_LABEL}](${COMPANY_WEBSITE})`),
        ],
      },
      {
        id: "kontakt",
        title: "Contact",
        blocks: [
          p(`Support: ${mailLink(SUPPORT_EMAIL)}`),
          p(`Privacy and legal: ${mailLink(PRIVACY_EMAIL)}`),
          p("Contact form: [vectobeat.uplytech.de/contact](/contact)"),
        ],
      },
      {
        id: "umsatzsteuer",
        title: "VAT",
        get blocks() {
          return [p(vatLine(OPEN.vatEn, "en"))]
        },
      },
      {
        id: "redaktion",
        title: "Responsible for editorial content",
        blocks: [p(`Responsible under Section 18(2) of the German Interstate Media Treaty for the blog and changelog: ${PROVIDER.name}, address as above.`)],
      },
      {
        id: "dsa",
        title: "Point of contact under the Digital Services Act",
        blocks: [
          p(
            `Single point of contact for authorities, the European Commission and the European Board for Digital Services (Art. 11 DSA) and for users (Art. 12 DSA): ${mailLink(PRIVACY_EMAIL)}. Languages: German, English.`,
          ),
          p(
            `Please report illegal content in the forum or in comments to ${mailLink(PRIVACY_EMAIL)}, with the link to the post and a short reason. We review every report and reply to you.`,
          ),
        ],
      },
      {
        id: "streitbeilegung",
        title: "Consumer dispute resolution",
        blocks: [p("We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.")],
      },
      {
        id: "marken",
        title: "Trademarks",
        blocks: [p("Discord is a trademark of Discord Inc. VectoBeat is not affiliated with Discord Inc. and is neither endorsed nor reviewed by Discord.")],
      },
    ],
  },
}
