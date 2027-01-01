/** What every part of the panel knows about the song. */
import { createContext, useContext } from "react"
import type { PlayerState } from "../use-music"

type Data = Record<string, unknown>

type Extra<R> = {
  /** What the player looks like if it works. Shown at once. */
  guess?: Partial<PlayerState>
  /** Confirmation. Changes of the queue get an undo button by themselves. */
  done?: string | ((_result: R) => string)
}

export type Act = <R = unknown>(_action: string, _data?: Data, _extra?: Extra<R>) => Promise<R | null>

export type Player = {
  guildId: string
  state: PlayerState | null
  /** True until the bot has answered for the first time. */
  loading: boolean
  /** The bot does not answer. `state` is the last thing it said. */
  away: boolean
  lastAnswer: Date | null
  /** Why there is nothing to show, for example no access. */
  problem: string | null
  act: Act
  /** The bot whose player is shown, if several play on this server. */
  bot: number
  pickBot: (_number: number) => void
  /** An action that waits for a voice channel, because nobody is in one. */
  asking: { action: string; data?: Data; extra?: Extra<any> } | null
  answer: (_channelId: string | null) => void
}

export const PlayerContext = createContext<Player | null>(null)
export const PositionContext = createContext(0)

export function usePlayer() {
  const player = useContext(PlayerContext)
  if (!player) throw new Error("usePlayer needs a PlayerProvider")
  return player
}

/** Where the song is right now, in milliseconds. Changes twice a second, so only small parts should use it. */
export const usePosition = () => useContext(PositionContext)
