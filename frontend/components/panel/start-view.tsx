"use client"

import { BlogNote } from "./blog-note"
import { BotAway } from "./bot-away"
import { groupEvenings } from "./evenings"
import { LaunchGift } from "./launch-gift"
import { usePlayer } from "./player-context"
import type { PanelServer } from "./server-switch"
import { SongSearch } from "./song-search"
import { AccessNote } from "./support-access"
import { useMusicList, type Track } from "./use-music"
import { cn } from "@/lib/utils"
import { EVENINGS, LastEvenings } from "./start/last-evenings"
import { NowLoading, Now } from "./start/now"
import { Moods } from "./start/moods"
import { ToDo } from "./start/to-do"

/** First page of a server: what is on, one tap to music, what is still to do, the last evenings. */
export function StartView({ server, onOpen }: { server: PanelServer; onOpen: (_view: string) => void }) {
  const { state, loading, away } = usePlayer()
  const song = state?.nowPlaying
  const { value: history, loading: historyLoading } = useMusicList<Track[]>(server.id, "history")
  const evenings = groupEvenings(history ?? [], EVENINGS)

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl">{server.name}</h1>
      <BotAway />
      {/* The music comes first, everything we would like to say comes after it. */}
      <fieldset hidden={!loading && !state} disabled={away} className={cn("min-w-0", away && "opacity-60 grayscale")}>
        {loading ? <NowLoading /> : song ? <Now onOpen={() => onOpen("player")} /> : null}
        <Moods first={!loading && !song} />
        <div className="mt-4 lg:max-w-2xl"><SongSearch /></div>
      </fieldset>
      <div className="mt-8 empty:hidden">
        <BlogNote />
        {!server.team && <AccessNote guildId={server.id} onOpen={() => onOpen("help")} />}
        {!server.team && <LaunchGift guildId={server.id} />}
      </div>
      <div className="mt-14 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ToDo server={server} history={history} ready={!loading && !historyLoading && !away} onOpen={onOpen} />
        <LastEvenings evenings={evenings} loading={historyLoading} onOpen={() => onOpen("history")} />
      </div>
    </>
  )
}
