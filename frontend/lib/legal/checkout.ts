/**
 * Age rules for ordering (issue #55, F9): free plan from 16, paid plans from 18.
 * Texts for the plan page and the Stripe order page. Panel copy uses "du".
 */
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
