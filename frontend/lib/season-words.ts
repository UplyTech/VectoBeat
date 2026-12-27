import type { Season } from "./season"

type Words = { en: string; de: string }

const CANDLES: Words[] = [
  { en: "First Sunday of Advent. The hat is itchy.", de: "Erster Advent. Die Mütze juckt." },
  { en: "Second candle. Still no presents.", de: "Zweite Kerze. Immer noch keine Geschenke." },
  { en: "Third candle. I smell something burning.", de: "Dritte Kerze. Riecht hier was verbrannt?" },
  { en: "Fourth candle. Do we have a playlist for Christmas Eve?", de: "Vierte Kerze. Haben wir eine Playlist für Heiligabend?" },
]

/** What the skull says by itself on such a day. */
export const greetingOf = (season: Season): Words => {
  if (season.id === "halloween") return { en: "For once I am in the right outfit.", de: "Einmal im Jahr bin ich passend angezogen." }
  if (season.id === "newyear") return { en: `${season.year}. New grooves, same skull.`, de: `${season.year}. Neue Rillen, alter Schädel.` }
  if (season.id === "birthday") return { en: `VectoBeat turns ${season.years}. I never age.`, de: `VectoBeat wird ${season.years}. Ich altere ja nicht.` }
  return season.candles ? CANDLES[season.candles - 1] : { en: "Merry Christmas. The sofa is taken.", de: "Frohe Weihnachten. Das Sofa ist schon besetzt." }
}

/** Printed around the label of the record. */
export const labelOf = (season: Season): Words => {
  if (season.id === "halloween") return { en: "Side B for boo", de: "Seite B wie Buh" }
  if (season.id === "newyear") return { en: `Hello ${season.year}`, de: `Hallo ${season.year}` }
  if (season.id === "birthday") return { en: `${season.years} years of VectoBeat`, de: `${season.years} Jahre VectoBeat` }
  return season.candles ? { en: `Advent, candle ${season.candles}`, de: `${season.candles}. Advent` } : { en: "Merry Christmas", de: "Frohe Weihnachten" }
}
