import { LEGAL_UPDATED } from "./company"
import type { LegalDocumentSet } from "./types"
import { DE_CONTRACT } from "./terms/de-contract"
import { DE_DUTIES } from "./terms/de-duties"
import { EN_CONTRACT } from "./terms/en-contract"
import { EN_DUTIES } from "./terms/en-duties"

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
    sections: [...DE_CONTRACT, ...DE_DUTIES],
  },
  en: {
    title: "Terms and conditions",
    lead: "for the VectoBeat Discord bot and panel",
    updated: LEGAL_UPDATED,
    sections: [...EN_CONTRACT, ...EN_DUTIES],
  },
}
