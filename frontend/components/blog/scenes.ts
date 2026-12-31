import type { Words } from "@/lib/i18n/translate"

/** Pictures of the skull in public/scenes. `ground` is the colour of the wall, `ink` what can be read on it. */
export const SCENES = {
  sofa: { ground: "#29125a", ink: "#ffffff", alt: { en: "The skull on the sofa with popcorn and a controller", de: "Der Totenkopf auf dem Sofa mit Popcorn und Controller" } },
  mixer: { ground: "#2f165f", ink: "#ffffff", alt: { en: "The skull behind two turntables", de: "Der Totenkopf hinter zwei Plattentellern" } },
  quiz: { ground: "#3f2478", ink: "#ffffff", alt: { en: "The skull with a question mark and a buzzer", de: "Der Totenkopf mit Fragezeichen und Buzzer" } },
  karaoke: { ground: "#351a58", ink: "#ffffff", alt: { en: "The skull sings into a microphone", de: "Der Totenkopf singt in ein Mikrofon" } },
  shelf: { ground: "#3b2270", ink: "#ffffff", alt: { en: "The skull in front of a shelf full of records", de: "Der Totenkopf vor einem Regal voller Schallplatten" } },
  desk: { ground: "#170a2e", ink: "#ffffff", alt: { en: "The skull at a laptop", de: "Der Totenkopf am Laptop" } },
  night: { ground: "#170a2e", ink: "#ffffff", alt: { en: "The skull reads by a lamp at night", de: "Der Totenkopf liest nachts unter einer Lampe" } },
  gaming: { ground: "#231150", ink: "#ffffff", alt: { en: "The skull behind a huge controller", de: "Der Totenkopf hinter einem riesigen Controller" } },
  crowd: { ground: "#2f165f", ink: "#ffffff", alt: { en: "Four friends with headphones on a sofa", de: "Vier Freunde mit Kopfhörern auf einem Sofa" } },
  locks: { ground: "#29125a", ink: "#ffffff", alt: { en: "The skull next to a big padlock", de: "Der Totenkopf neben einem großen Schloss" } },
  mail: { ground: "#29125a", ink: "#ffffff", alt: { en: "The skull with a letter and a speech bubble", de: "Der Totenkopf mit Brief und Sprechblase" } },
  radio: { ground: "#3b2270", ink: "#ffffff", alt: { en: "The skull listens to an old radio", de: "Der Totenkopf hört ein altes Radio" } },
  clock: { ground: "#2f1043", ink: "#ffffff", alt: { en: "The skull in front of a huge clock", de: "Der Totenkopf vor einer riesigen Uhr" } },
  gift: { ground: "#3f2478", ink: "#ffffff", alt: { en: "The skull with a party hat and a present", de: "Der Totenkopf mit Partyhut und Geschenk" } },
  sound: { ground: "#351a58", ink: "#ffffff", alt: { en: "The skull next to big headphones", de: "Der Totenkopf neben großen Kopfhörern" } },
  move: { ground: "#231150", ink: "#ffffff", alt: { en: "The skull between moving boxes", de: "Der Totenkopf zwischen Umzugskartons" } },
  ideas: { ground: "#231150", ink: "#ffffff", alt: { en: "The skull next to a glowing light bulb", de: "Der Totenkopf neben einer leuchtenden Glühbirne" } },
  podium: { ground: "#2f165f", ink: "#ffffff", alt: { en: "The skull with a cup between two medals", de: "Der Totenkopf mit Pokal zwischen zwei Medaillen" } },
  stars: { ground: "#29125a", ink: "#ffffff", alt: { en: "Five stars above the skull", de: "Fünf Sterne über dem Totenkopf" } },
  workshop: { ground: "#3b2270", ink: "#ffffff", alt: { en: "The skull inspects a record, tools beside it", de: "Der Totenkopf prüft eine Platte, daneben Werkzeug" } },
  globe: { ground: "#170a2e", ink: "#ffffff", alt: { en: "The skull with a globe and speech bubbles", de: "Der Totenkopf mit Weltkugel und Sprechblasen" } },
  road: { ground: "#351a58", ink: "#ffffff", alt: { en: "The skull looks at a path with flags", de: "Der Totenkopf schaut auf einen Weg mit Fahnen" } },
  camera: { ground: "#3f2478", ink: "#ffffff", alt: { en: "The skull in front of a camera", de: "Der Totenkopf vor einer Kamera" } },
  tapes: { ground: "#2f1043", ink: "#ffffff", alt: { en: "The skull between stacks of tapes", de: "Der Totenkopf zwischen Kassettenstapeln" } },
  coins: { ground: "#231150", ink: "#ffffff", alt: { en: "The skull next to stacks of coins", de: "Der Totenkopf neben Münzstapeln" } },
  megaphone: { ground: "#351a58", ink: "#ffffff", alt: { en: "The skull with a big megaphone", de: "Der Totenkopf mit großem Megafon" } },
} as const satisfies Record<string, { ground: string; ink: string; alt: Words }>

export type SceneId = keyof typeof SCENES
export const sceneOf = (id: string | null | undefined): SceneId => (id && Object.hasOwn(SCENES, id) ? (id as SceneId) : "mixer")
