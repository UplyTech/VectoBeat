import type { Term } from "./glossary/shared"
import { DISCORD_TERMS } from "./glossary/discord"
import { SONG_TERMS } from "./glossary/songs"
import { STYLE_TERMS } from "./glossary/styles"
import { BOT_TERMS } from "./glossary/bot"

export type { TermGroup, Term } from "./glossary/shared"

/** Words that people look up on a Discord server with music. Pages sort them by the language they show. */
export const TERMS: Term[] = [...DISCORD_TERMS, ...SONG_TERMS, ...STYLE_TERMS, ...BOT_TERMS]
