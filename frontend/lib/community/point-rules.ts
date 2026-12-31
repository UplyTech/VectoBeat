/** What brings points. Reviews bring none, because a paid opinion is worth nothing. */
export const POINTS = { solution: 10, idea: 25, playlist: 15 } as const
export const LEVEL_POINTS = [5, 10, 25, 50]
export const POINTS_PER_DAY = 50
/** So many days can be exchanged at once. */
export const DAY_CHOICES = [1, 3, 7] as const
