"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/** Plays the demo song at the chosen loudness, 0 to 100. */
export function usePreview(volume: number) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const context = useRef<AudioContext | null>(null)
  const gain = useRef<GainNode | null>(null)
  const level = useRef(volume)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    level.current = volume
    if (gain.current) gain.current.gain.value = volume / 100
  }, [volume])

  const stop = useCallback(() => {
    audio.current?.pause()
    setPlaying(false)
  }, [])

  const toggle = useCallback(async () => {
    if (audio.current && !audio.current.paused) return stop()
    try {
      if (!audio.current) {
        const player = new Audio("/demo/rooftop.mp3")
        player.loop = true
        // iPhones ignore `audio.volume`, so the loudness goes through a gain node.
        context.current = new AudioContext()
        gain.current = context.current.createGain()
        context.current.createMediaElementSource(player).connect(gain.current).connect(context.current.destination)
        audio.current = player
      }
      gain.current!.gain.value = level.current / 100
      await context.current!.resume()
      await audio.current.play()
      setPlaying(true)
    } catch {
      setPlaying(false)
    }
  }, [stop])

  useEffect(
    () => () => {
      audio.current?.pause()
      void context.current?.close()
    },
    [],
  )
  return { playing, toggle, stop }
}
