/** A language goes online for everybody once so much of it is translated and checked. The bot has the same number (bot/src/utils/i18n.py). */
export const ONLINE_FROM = 0.8
export const isFarEnough = ({ done, total }: { done: number; total: number }) => total > 0 && done >= total * ONLINE_FROM
