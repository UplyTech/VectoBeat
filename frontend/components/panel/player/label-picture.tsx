"use client"

/** The picture in the middle of the record. */
import type { ReactNode } from "react"
import Image from "next/image"
import { Cover } from "../cover"
import { useOwnRecord } from "@/components/community/use-own-record"
import { SpinningRecord } from "../spinning-record"
import { usePosition } from "../player-context"
import { ServerIcon, type PanelServer } from "../server-switch"
import type { RecordLabel, Track } from "../use-music"

/** Own part of the page, because the arm moves with the song. */
export function Deckwork(props: { song: Track | null; playing: boolean; picture: (_song: Track | null) => ReactNode }) {
  const position = usePosition()
  const record = useOwnRecord()
  return <SpinningRecord {...props} look={record.id === "black" ? undefined : record} progress={props.song?.duration ? position / props.song.duration : 0} />
}

export function LabelPicture({ label, song, server }: { label: RecordLabel; song: Track | null; server: PanelServer }) {
  if (label === "server") return <ServerIcon server={server} className="size-full rounded-full text-2xl" />
  if (label === "logo" || !song) return <Image src="/logo.png" alt="" width={120} height={120} className="size-full rounded-full object-cover" />
  return <Cover title={song.title} url={song.artworkUrl} className="size-full rounded-full" />
}
