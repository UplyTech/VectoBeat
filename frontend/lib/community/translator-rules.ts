/** Pro days for accepted translations: so many texts bring so many days. Together 90 days, more cannot be earned. */
export const PRO_STEPS = [
  { texts: 50, days: 7 },
  { texts: 200, days: 14 },
  { texts: 500, days: 30 },
  { texts: 1500, days: 39 },
] as const
export const MOST_DAYS = PRO_STEPS.reduce((sum, step) => sum + step.days, 0)

export const daysFor = (texts: number) => PRO_STEPS.reduce((sum, step) => sum + (texts >= step.texts ? step.days : 0), 0)
export const nextStep = (texts: number) => PRO_STEPS.find((step) => texts < step.texts) ?? null
