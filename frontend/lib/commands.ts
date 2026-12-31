import { readCommands, type BotCommand } from "./bot-commands"
import { getBotStatus } from "./bot-status"
import { getStoredBotCommands, saveBotCommands } from "./db"

type Feed = { commands?: unknown; commandsVersion?: unknown }
type Deps = { status?: () => Promise<Feed | null>; stored?: () => Promise<unknown[]>; save?: (feed: Array<Record<string, unknown>>) => Promise<boolean> }

export const createCommandSource = (deps: Deps = {}) => {
  const status = deps.status ?? (getBotStatus as () => Promise<Feed | null>)
  const stored = deps.stored ?? getStoredBotCommands
  const save = deps.save ?? saveBotCommands
  let savedVersion: string | null = null

  /**
   * What the running bot can do right now. The list is written down whenever it
   * changes, and that copy answers while the bot is away.
   */
  return async (): Promise<BotCommand[]> => {
    const feed = await status().catch(() => null)
    const live = readCommands(feed?.commands)
    if (!live.length) return readCommands(await stored())
    const version = typeof feed?.commandsVersion === "string" ? feed.commandsVersion : null
    if (version && version !== savedVersion) {
      savedVersion = version
      if (!(await save(feed!.commands as Array<Record<string, unknown>>))) savedVersion = null
    }
    return live
  }
}

export const getBotCommands = createCommandSource()
