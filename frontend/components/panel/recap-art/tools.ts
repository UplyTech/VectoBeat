/** Pictures and broken lines. */

const pictures = new Map<string, Promise<HTMLImageElement>>()

export const picture = (src: string) => {
  const known = pictures.get(src)
  if (known) return known
  const next = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
  pictures.set(src, next)
  return next
}

/** Breaks words into lines, but not at a protected space. The last line ends with an ellipsis if there is more. */
export const wrapWords = (words: string, room: number, most: number, width: (_line: string) => number) => {
  const lines: string[] = []
  for (const word of words.split(/[ \n]+/).filter(Boolean)) {
    const last = lines[lines.length - 1]
    if (last !== undefined && width(`${last} ${word}`) <= room) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  const cut = lines.length > most
  return lines.slice(0, most).map((line, i) => {
    let shown = cut && i === most - 1 ? `${line} …` : line
    while (width(shown) > room && shown.length > 2) shown = `${shown.replace(/ ?…$/, "").slice(0, -1).trimEnd()}…`
    return shown
  })
}
