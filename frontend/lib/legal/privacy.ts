import { LEGAL_UPDATED, PANEL_HOST } from "./company"
import type { LegalDocumentSet } from "./types"
import { DE_ACCOUNT } from "./privacy/de-account"
import { DE_CONTACT } from "./privacy/de-contact"
import { DE_RIGHTS } from "./privacy/de-rights"
import { EN_ACCOUNT } from "./privacy/en-account"
import { EN_CONTACT } from "./privacy/en-contact"
import { EN_RIGHTS } from "./privacy/en-rights"

export const privacy: LegalDocumentSet = {
  de: {
    title: "Datenschutzerklärung",
    lead: `Für die Website und das Panel unter ${PANEL_HOST} und für den Discord-Bot VectoBeat.`,
    updated: LEGAL_UPDATED,
    sections: [...DE_ACCOUNT, ...DE_CONTACT, ...DE_RIGHTS],
  },
  en: {
    title: "Privacy policy",
    lead: `For the website and panel at ${PANEL_HOST} and for the VectoBeat Discord bot.`,
    updated: LEGAL_UPDATED,
    sections: [...EN_ACCOUNT, ...EN_CONTACT, ...EN_RIGHTS],
  },
}
