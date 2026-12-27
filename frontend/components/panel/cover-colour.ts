"use client"

import { useEffect, useState } from "react"
import { tintOf, tintsOf } from "./cover"
import { useRoom } from "./room-context"
import type { Track } from "./use-music"
import { paletteOf } from "@/lib/cover-palette"

const SIZE = 16
/** Without a song: the violet of VectoBeat. */
const QUIET = { main: "#6d3bd1", all: ["#6d3bd1", "#ff8a1e"] }

/** Strongest colour of a picture: pale, grey and black dots count less. */
const strongest = (data: Uint8ClampedArray) => {
  const sum = [0, 0, 0]
  let weight = 0
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const share = (Math.max(r, g, b) - Math.min(r, g, b)) ** 2 + 1
    sum[0] += r * share
    sum[1] += g * share
    sum[2] += b * share
    weight += share
  }
  return `rgb(${sum.map((value) => Math.round(value / weight)).join(" ")})`
}

/** Reads the pixels of a cover. Null if the other site does not allow it. */
const pixelsOf = (url: string) =>
  new Promise<Uint8ClampedArray | null>((resolve) => {
    const picture = new Image()
    // Without permission from the other site the picture may be shown, but not read.
    picture.crossOrigin = "anonymous"
    picture.onerror = () => resolve(null)
    picture.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = SIZE
        const context = canvas.getContext("2d")!
        context.drawImage(picture, 0, 0, SIZE, SIZE)
        resolve(context.getImageData(0, 0, SIZE, SIZE).data)
      } catch {
        resolve(null)
      }
    }
    picture.src = url
  })

type Found = { main: string; all: string[] }
const known = new Map<string, Found>()

/** The colours of a song: read from its cover, or those of the drawn label. */
export function useCoverColours(song: Track | null | undefined): Found {
  const url = song?.artworkUrl ?? ""
  const [found, setFound] = useState<{ url: string; value: Found } | null>(null)
  useEffect(() => {
    if (!url) return
    const old = known.get(url)
    if (old) return setFound({ url, value: old })
    let gone = false
    void pixelsOf(url).then((data) => {
      if (!data) return
      const value = { main: strongest(data), all: paletteOf(data) }
      known.set(url, value)
      if (!gone) setFound({ url, value })
    })
    return () => {
      gone = true
    }
  }, [url])
  if (!song) return QUIET
  if (url && found?.url === url) return found.value
  return { main: tintOf(song.title), all: tintsOf(song.title) }
}

export const useCoverColour = (song: Track | null | undefined) => useCoverColours(song).main

/** Colour of the player: the one of the cover, or always the same if the server has chosen that. */
export function usePlayerColour(song: Track | null | undefined) {
  const cover = useCoverColour(song)
  return useRoom()?.light ?? cover
}
