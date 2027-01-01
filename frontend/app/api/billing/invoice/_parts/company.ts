/** Who sends the invoice. */
import { PROVIDER, SUPPORT_EMAIL } from "@/lib/legal/company"
import type { Words } from "@/lib/i18n/translate"

// Issue #55: same provider data as the legal notice (address from NOTICE,
// owner decision F2), no phone (F3), role address (F4). No VAT ID until the
// tax adviser has settled the tax status; the placeholder ID is gone.
export const COMPANY = {
  name: `${PROVIDER.name} · ${PROVIDER.tradeName}`,
  line1: "VectoBeat",
  line2: PROVIDER.street,
  city: PROVIDER.postalCity,
  country: { en: PROVIDER.countryEn, de: PROVIDER.countryDe },
  email: SUPPORT_EMAIL,
}

/** Payment states of Stripe checkouts, invoices and subscriptions. Others are printed as they come. */
export const PAYMENT_STATUS: Record<string, Words> = {
  paid: { en: "PAID", de: "BEZAHLT" },
  unpaid: { en: "UNPAID", de: "UNBEZAHLT" },
  no_payment_required: { en: "NOTHING DUE", de: "NICHTS OFFEN" },
  open: { en: "OPEN", de: "OFFEN" },
  draft: { en: "DRAFT", de: "ENTWURF" },
  void: { en: "VOID", de: "STORNIERT" },
  uncollectible: { en: "UNPAID", de: "UNBEZAHLT" },
  active: { en: "ACTIVE", de: "AKTIV" },
  trialing: { en: "TRIAL", de: "TESTPHASE" },
  past_due: { en: "OVERDUE", de: "ÜBERFÄLLIG" },
  canceled: { en: "CANCELLED", de: "GEKÜNDIGT" },
  incomplete: { en: "INCOMPLETE", de: "OFFEN" },
}

export const stripIdentifierPrefix = (value?: string | null) => {
  if (!value) return null
  return value.replace(/^[a-z]+_test_/i, "").replace(/^[a-z]+_/i, "")
}
