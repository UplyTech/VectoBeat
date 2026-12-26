"use client"

import { useEffect, useState } from "react"
import { tintOf } from "./cover"
import type { Track } from "./use-music"

const SIZE = 16
const known = new Map<string, string>()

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

/** Colour for the ground behind a song, read from its cover. Without one it is the colour of the drawn label. */
export function useCoverColour(song: Track | null | undefined) {
  const url = song?.artworkUrl ?? ""
  const [colour, setColour] = useState<{ url: string; value: string } | null>(null)
  useEffect(() => {
    if (!url) return
    if (known.has(url)) return setColour({ url, value: known.get(url)! })
    const picture = new Image()
    // Without permission from the other site the picture may be shown, but not read.
    picture.crossOrigin = "anonymous"
    picture.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = SIZE
        const context = canvas.getContext("2d")!
        context.drawImage(picture, 0, 0, SIZE, SIZE)
        const value = strongest(context.getImageData(0, 0, SIZE, SIZE).data)
        known.set(url, value)
        setColour({ url, value })
      } catch {
        // Not readable: the colour of the label stays.
      }
    }
    picture.src = url
    return () => {
      picture.onload = null
    }
  }, [url])
  if (!song) return "#6d3bd1"
  return colour?.url === url && url ? colour.value : tintOf(song.title)
}
