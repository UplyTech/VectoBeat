/** Gets the pictures of a month ready. */
import { useMemo } from "react"
import type { Slide } from "../recap-art"
import { spell, weekdays } from "../when"
import { useLocale, useText } from "@/lib/ui-language"

export type Recap = {
  key: string
  songs: number
  ms: number
  evenings: number
  first: { title: string; author: string; playedAt: string } | null
  top: Array<{ title: string; author: string; plays: number }>
  artists: Array<{ name: string; plays: number }>
  loudest: { weekday: number; hour: number; songs: number }
  longest: { day: string; songs: number }
  months: number[] | null
}

export type Post = { on: boolean; channelId: string | null }

export type Answer = {
  available: Array<{ key: string; songs: number; running: boolean }>
  since: string
  recap: Recap | null
  options: Post
  textChannels: Array<{ id: string; name: string }>
}

export const dayOf = (value: string) => new Date(`${value}T12:00:00Z`)

/** The pictures of one recap, in the language of the page. */
export function useSlides(recap: Recap | null | undefined, running: boolean) {
  const text = useText()
  const locale = useLocale()
  return useMemo<Slide[]>(() => {
    if (!recap) return []
    const year = recap.key.length === 4
    const name = year ? recap.key : dayOf(`${recap.key}-01`).toLocaleDateString(locale, { month: "long", timeZone: "UTC" })
    const date = (value: Date, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => value.toLocaleDateString(locale, options)
    const songs = (count: number) => text({ en: count === 1 ? "1 song" : `${count.toLocaleString(locale)} songs`, de: count === 1 ? "1 Lied" : `${count.toLocaleString(locale)} Lieder` })
    const { loudest, longest, first } = recap
    const slides: Array<Slide | null> = [
      {
        id: "start",
        ground: year ? "orange" : "night",
        lead: running ? text({ en: "So far", de: "Bis jetzt" }) : text({ en: "Looking back", de: "Rückblick" }),
        big: text({ en: `Our ${name} in music`, de: `Unser ${name} in Musik` }),
        under: text({ en: `${songs(recap.songs)} on ${recap.evenings} ${recap.evenings === 1 ? "evening" : "evenings"}`, de: `${songs(recap.songs)} an ${recap.evenings} ${recap.evenings === 1 ? "Abend" : "Abenden"}` }),
      },
      first && { id: "first", ground: "violet", lead: text({ en: "It began with", de: "Los ging es mit" }), big: first.title, under: text({ en: `by ${first.author}, on ${date(new Date(first.playedAt))}`, de: `von ${first.author}, am ${date(new Date(first.playedAt))}` }) },
      { id: "top", ground: "night", lead: text({ en: "On repeat", de: "Rauf und runter" }), big: text({ en: "Our top songs", de: "Unsere Top-Lieder" }), list: recap.top.map((song) => ({ name: song.title, note: text({ en: `${song.plays} times`, de: `${song.plays}-mal` }) })) },
      {
        id: "hour",
        ground: "violet",
        lead: text({ en: "Our loudest hour", de: "Unsere lauteste Stunde" }),
        big: text({ en: `${weekdays(locale, "long")[loudest.weekday]}, ${loudest.hour}:00`, de: `${weekdays(locale, "long")[loudest.weekday]}, ${loudest.hour}\u00a0Uhr` }),
        under: text({ en: `${songs(loudest.songs)} played in it`, de: `Darin liefen ${songs(loudest.songs)}` }),
        hour: loudest.hour,
      },
      recap.months && {
        id: "months",
        ground: "night",
        lead: text({ en: "Our strongest month", de: "Unser stärkster Monat" }),
        big: dayOf(`${recap.key}-${String(recap.months.indexOf(Math.max(...recap.months)) + 1).padStart(2, "0")}-01`).toLocaleDateString(locale, { month: "long", timeZone: "UTC" }),
        bars: recap.months.map((value, month) => ({ name: dayOf(`${recap.key}-${String(month + 1).padStart(2, "0")}-01`).toLocaleDateString(locale, { month: "narrow", timeZone: "UTC" }), value })),
      },
      {
        id: "evenings",
        ground: "orange",
        lead: text({ en: "Together in the channel", de: "Zusammen im Kanal" }),
        big: text({ en: `${recap.evenings} ${recap.evenings === 1 ? "evening" : "evenings"}`, de: `${recap.evenings} ${recap.evenings === 1 ? "Abend" : "Abende"}` }),
        under: text({ en: `Most played on ${date(dayOf(longest.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}: ${songs(longest.songs)}`, de: `Am meisten lief am ${date(dayOf(longest.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}: ${songs(longest.songs)}` }),
      },
      {
        id: "time",
        ground: "night",
        lead: text({ en: "Music altogether", de: "Musik insgesamt" }),
        big: spell(recap.ms, locale),
        under: recap.artists.length ? text({ en: `Most of ${new Intl.ListFormat(locale).format(recap.artists.map((artist) => artist.name))}`, de: `Am meisten von ${new Intl.ListFormat(locale).format(recap.artists.map((artist) => artist.name))}` }) : undefined,
      },
    ]
    return slides.filter((slide) => slide !== null)
  }, [recap, running, text, locale])
}

export const wordsOf = (slide: Slide) => [slide.lead, slide.big, slide.under, ...(slide.list ?? []).map((row, i) => `${i + 1}. ${row.name}, ${row.note}`), ...(slide.bars ?? []).map((bar) => `${bar.name} ${bar.value}`)].filter(Boolean).join(". ")
