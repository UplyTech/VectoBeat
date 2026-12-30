import { imprint } from "./imprint"
import { privacy } from "./privacy"
import { terms } from "./terms"
import { withdrawal } from "./withdrawal"

/** Legal texts that can be saved as a PDF, by the name in the address. */
export const LEGAL_DOCUMENTS = { privacy, terms, imprint, withdrawal } as const
export type LegalDocumentId = keyof typeof LEGAL_DOCUMENTS
