import { readFile } from "node:fs/promises"
import path from "node:path"
import { ImageResponse } from "next/og"
import { NextResponse, type NextRequest } from "next/server"
import { readSharePicture, type SharePicture } from "@/lib/share-picture"

const SIZE = { width: 1200, height: 630 }
const GROUNDS = { violet: { ground: "#2a1156", ring: "#4a2391", words: "#ffffff" }, orange: { ground: "#ff8a1e", ring: "#e06a05", words: "#1a0b02" } } as const
const RINGS = [150, 190, 230, 270, 310, 350, 390, 430]

const file = (name: string) => readFile(path.join(process.cwd(), "public", name))
const picture = async (name: string) => `data:image/png;base64,${(await file(name)).toString("base64")}`

const draw = async ({ title, object, ground }: SharePicture) => {
  const colours = GROUNDS[ground]
  const [latin, extended, thing, logo] = await Promise.all([file("og/anybody-latin.ttf"), file("og/anybody-latin-ext.ttf"), picture(`og/${object}.png`), picture("logo.png")])
  const size = title.length > 70 ? 52 : title.length > 38 ? 66 : 84
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: colours.ground, color: colours.words, fontFamily: "Anybody", position: "relative" }}>
        <svg width={SIZE.width} height={SIZE.height} viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} style={{ position: "absolute", left: 0, top: 0 }}>
          {RINGS.map((radius) => (
            <circle key={radius} cx={940} cy={330} r={radius} fill="none" stroke={colours.ring} strokeWidth={3} />
          ))}
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thing} alt="" width={430} height={430} style={{ position: "absolute", right: 45, top: 115, objectFit: "contain" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 760, padding: "64px 0 60px 72px" }}>
          <div style={{ display: "flex", fontSize: size, lineHeight: 1.04, letterSpacing: "-0.02em" }}>{title}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 36 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt="" width={64} height={64} style={{ borderRadius: 14 }} />
            VectoBeat
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      fonts: [
        { name: "Anybody", data: latin, weight: 800 },
        { name: "Anybody", data: extended, weight: 800 },
      ],
      // The address changes with the words, so the picture never has to be drawn again.
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
  )
}

export async function GET(request: NextRequest) {
  const wanted = readSharePicture(request.nextUrl.searchParams)
  if (!wanted) return NextResponse.json({ error: "not_found" }, { status: 404 })
  return draw(wanted)
}
