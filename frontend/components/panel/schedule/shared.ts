/** What several files here share. */
import type { Board } from "../schedule-extras"
import { wallClock } from "../week"

export type NightEvent = Board["events"]["upcoming"][number] & ReturnType<typeof wallClock> & { date: Date }

/** Height of an hour in the week. */
export const HOUR = 62
