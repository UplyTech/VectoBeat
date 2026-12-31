import type { ReactNode } from "react"

/** Where each word of a heading comes from. Fixed values, so that server and browser draw the same. */
const FROM: Array<[string, string, string]> = [["-90px", "40px", "-14deg"], ["30px", "110px", "9deg"], ["120px", "-30px", "12deg"], ["-40px", "-70px", "-8deg"], ["70px", "90px", "16deg"]]

/** A heading that puts itself together word by word. Anything but plain text stays as it is. */
export function Words({ children, now }: { children: ReactNode; now?: boolean }) {
  if (typeof children !== "string") return children
  return children.split(" ").map((word, i) => {
    const [x, y, turn] = FROM[(i * 3 + children.length) % FROM.length]
    return (
      <span key={i}>
        {i > 0 && " "}
        <span className={now ? "word word-now" : "word"} style={{ "--fx": x, "--fy": y, "--fr": turn, "--at": i } as React.CSSProperties}>{word}</span>
      </span>
    )
  })
}
