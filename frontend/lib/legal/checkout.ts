/**
 * Age rules for ordering (issue #55, F9): free plan from 16, paid plans from 18.
 * Texts for the plan page and the Stripe order page. Panel copy uses "du".
 */
/** Shown instead of the order button while PAYMENTS_ENABLED is off (#80). */
export const PAYMENTS_SOON_COPY = {
  de: "Bezahlpläne folgen in Kürze",
  en: "Paid plans are coming soon",
} as const

export const PAID_PLAN_MIN_AGE = 18
export const FREE_PLAN_MIN_AGE = 16

/** Shown by Stripe above the order button. */
export const checkoutAgeNotice = (stripeLocale: string) =>
  stripeLocale === "de" || stripeLocale === "auto"
    ? "Bezahlte Pläne nur für Personen ab 18 Jahren. Es gelten unsere AGB und die Widerrufsbelehrung."
    : "Paid plans are only for persons aged 18 or over. Our terms and withdrawal notice apply."

export const AGE_CONFIRMATION_COPY = {
  de: {
    label: "Ich bin mindestens 18 Jahre alt.",
    hint: "Bezahlte Pläne gibt es ab 18 Jahren, den kostenlosen Plan ab 16. Es gelten die AGB und die Widerrufsbelehrung.",
    terms: "AGB",
    withdrawal: "Widerrufsbelehrung",
    required: "Bitte bestätige, dass du mindestens 18 Jahre alt bist. Bezahlte Pläne gibt es erst ab 18.",
  },
  en: {
    label: "I am at least 18 years old.",
    hint: "Paid plans are available from 18, the free plan from 16. Our terms and withdrawal notice apply.",
    terms: "Terms",
    withdrawal: "Withdrawal notice",
    required: "Please confirm that you are at least 18 years old. Paid plans are only available from 18.",
  },
} as const

/**
 * Request to start before the withdrawal period ends (§ 356 Abs. 4,
 * § 357a Abs. 2 BGB; review H2). Required on the plan page, checked by the
 * server like the age confirmation, time stored in the Stripe metadata.
 */
export const EARLY_START_COPY = {
  de: {
    label:
      "Ich verlange ausdrücklich, dass VectoBeat vor Ablauf der Widerrufsfrist mit der Leistung beginnt, und weiß, dass ich bei Widerruf Wertersatz für die bis dahin erbrachte Leistung schulde.",
    required:
      "Bitte bestätige, dass VectoBeat vor Ablauf der Widerrufsfrist beginnen soll und du bei Widerruf Wertersatz schuldest. Ohne diese Bestätigung können wir den Plan nicht sofort freischalten.",
  },
  en: {
    label:
      "I expressly request that VectoBeat starts the service before the withdrawal period ends, and I know that if I withdraw I owe compensation for the service provided up to that point.",
    required:
      "Please confirm that VectoBeat should start before the withdrawal period ends and that you owe compensation if you withdraw. Without this confirmation we cannot unlock the plan right away.",
  },
} as const

/**
 * § 312j Abs. 3 BGB: our own order button before Stripe. Stripe Checkout
 * (hosted) cannot rename its own button; `submit_type: "subscribe"` gives
 * "Abonnieren"/"Subscribe", and ORDER_BINDING_NOTICE stands right above it.
 */
export const ORDER_BUTTON_COPY = {
  de: "Zahlungspflichtig abonnieren",
  en: "Subscribe with obligation to pay",
} as const

export const ORDER_BINDING_NOTICE = {
  de: "Mit Klick auf „Abonnieren“ bestellst du zahlungspflichtig.",
  en: "Clicking “Subscribe” places an order with obligation to pay.",
} as const

export type BillingCycle = "monthly" | "yearly"

/**
 * Term, renewal and cancellation for the chosen billing cycle (§ 312j Abs. 2
 * BGB; review H3). Wording follows terms § 7; the cycle is the interval the
 * Stripe price recurs with. Shown on the plan page and right above the
 * Stripe order button.
 */
export const checkoutTermsNotice = (language: "de" | "en", cycle: BillingCycle) => {
  if (language === "de") {
    return cycle === "monthly"
      ? "Laufzeit 1 Monat. Der Plan verlängert sich automatisch um jeweils 1 Monat, wenn du nicht bis zum Ende des laufenden Monats kündigst. Kündigen kannst du im Konto über das Stripe-Kundenportal oder per E-Mail."
      : "Laufzeit 12 Monate, Zahlung im Voraus. Kündigst du nicht bis zum Ende der Laufzeit, läuft der Plan auf unbestimmte Zeit weiter und ist dann jederzeit mit einer Frist von 1 Monat kündbar. Kündigen kannst du im Konto über das Stripe-Kundenportal oder per E-Mail."
  }
  return cycle === "monthly"
    ? "Term 1 month. The plan renews automatically for 1 month at a time unless you cancel before the end of the current month. You can cancel in your account via the Stripe customer portal or by email."
    : "Term 12 months, paid in advance. If you do not cancel before the end of the term, the plan continues indefinitely and can then be cancelled at any time with 1 month's notice. You can cancel in your account via the Stripe customer portal or by email."
}

const stripeLanguage = (stripeLocale: string): "de" | "en" =>
  stripeLocale === "de" || stripeLocale === "auto" ? "de" : "en"

/** Text above the Stripe order button: term and renewal first, then age and terms. */
export const checkoutSubmitNotice = (stripeLocale: string, cycle: BillingCycle) =>
  `${ORDER_BINDING_NOTICE[stripeLanguage(stripeLocale)]} ${checkoutTermsNotice(stripeLanguage(stripeLocale), cycle)} ${checkoutAgeNotice(stripeLocale)}`
