import type { ReactNode } from "react"
import type { Motif } from "@/lib/community/achievements"

/** Pictures for the achievements, drawn in a box of 24. `cut` is the ground that shows through the holes. */
export const drawMotif = (motif: Motif, cut: string): ReactNode => {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const
  switch (motif) {
    case "note":
      return <><path d="M8 5.2 19 3v11.8h-2.4V8.2L10.4 9.5v8.5H8z" /><ellipse cx="7.2" cy="18.2" rx="3.3" ry="2.5" transform="rotate(-18 7.2 18.2)" /><ellipse cx="15.8" cy="15" rx="3.3" ry="2.5" transform="rotate(-18 15.8 15)" /></>
    case "heart":
      return <path d="M12 20.8C5.6 16.2 2.4 12.6 2.4 8.8c0-3 2.3-5 5-5 1.9 0 3.6 1 4.6 2.8 1-1.8 2.7-2.8 4.6-2.8 2.7 0 5 2 5 5 0 3.8-3.2 7.4-9.6 12z" />
    case "globe":
      return <g {...line} strokeWidth={1.8}><circle cx="12" cy="12" r="9.3" /><ellipse cx="12" cy="12" rx="4.2" ry="9.3" /><path d="M3.6 8.4c5 1.4 11.8 1.4 16.8 0M3.6 15.6c5-1.4 11.8-1.4 16.8 0" /></g>
    case "moon":
      return <><path d="M20.4 14.8A9.2 9.2 0 1 1 9.2 3.6a7.4 7.4 0 0 0 11.2 11.2z" /><path d="m17.2 2.6 1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" /></>
    case "speaker":
      return <><rect x="4.8" y="2.2" width="14.4" height="19.6" rx="2.6" /><circle cx="12" cy="15" r="4.6" fill={cut} /><circle cx="12" cy="15" r="1.9" /><circle cx="12" cy="6.6" r="2" fill={cut} /></>
    case "clock":
      return <><circle cx="12" cy="12" r="9.8" /><path d="M12 6.2V12l4 2.6" {...line} stroke={cut} strokeWidth={2.3} /></>
    case "calendar":
      return <><rect x="2.8" y="4.4" width="18.4" height="17" rx="2.6" /><path d="M7.8 2.2v4M16.2 2.2v4" {...line} strokeWidth={2.4} /><path d="M2.8 9.6h18.4" {...line} stroke={cut} strokeWidth={1.6} /><g fill={cut}><circle cx="7.6" cy="13.2" r="1.3" /><circle cx="12" cy="13.2" r="1.3" /><circle cx="16.4" cy="13.2" r="1.3" /><circle cx="7.6" cy="17.4" r="1.3" /><circle cx="12" cy="17.4" r="1.3" /></g></>
    case "mic":
      return <><rect x="8.2" y="1.8" width="7.6" height="12.6" rx="3.8" /><path d="M4.8 11a7.2 7.2 0 0 0 14.4 0M12 18.2v3.4M8.2 21.8h7.6" {...line} /><path d="M10.4 6h3.2M10.4 9h3.2" {...line} stroke={cut} strokeWidth={1.3} /></>
    case "repeat":
      return <><path d="M4 11.4V9.6a4 4 0 0 1 4-4h8.4M20 12.6v1.8a4 4 0 0 1-4 4H7.6" {...line} strokeWidth={2.6} /><path d="m15.8 1.4 5.6 4.2-5.6 4.2zM8.2 14.2l-5.6 4.2 5.6 4.2z" /></>
    case "bubble":
      return <><path d="M4.6 3.2h14.8A2.8 2.8 0 0 1 22.2 6v8.6a2.8 2.8 0 0 1-2.8 2.8H12l-5.4 4.4v-4.4h-2a2.8 2.8 0 0 1-2.8-2.8V6a2.8 2.8 0 0 1 2.8-2.8z" /><g fill={cut}><circle cx="7.4" cy="10.3" r="1.5" /><circle cx="12" cy="10.3" r="1.5" /><circle cx="16.6" cy="10.3" r="1.5" /></g></>
    case "tick":
      return <path d="m2.4 12.8 3.7-3.7 4.2 4.2L18 5.4l3.7 3.7L10.3 20.6z" />
    case "bulb":
      return <><path d="M12 1.8a7.4 7.4 0 0 0-4.5 13.3c.9.7 1.3 1.6 1.3 2.5h6.4c0-.9.4-1.8 1.3-2.5A7.4 7.4 0 0 0 12 1.8z" /><path d="M9 19.6h6M10.2 22h3.6" {...line} strokeWidth={1.7} /><path d="M9.6 9.4 12 11.6l2.4-2.2M12 11.6v5" {...line} stroke={cut} strokeWidth={1.3} /></>
    case "hand":
      return <><rect x="5.9" y="5.6" width="2.9" height="10" rx="1.45" /><rect x="9.2" y="2" width="2.9" height="12" rx="1.45" /><rect x="12.5" y="2.8" width="2.9" height="12" rx="1.45" /><rect x="15.8" y="5.2" width="2.9" height="11" rx="1.45" /><path d="M5.9 12.4h12.8v3.2a6.4 6.4 0 0 1-6.4 6.4c-2.7 0-4.4-1.2-5.8-3.5l-3.7-5.3c-1-1.7 1.2-3.2 2.5-1.7z" /></>
    case "friends":
      return <><circle cx="8" cy="7.6" r="3.9" /><circle cx="16.9" cy="8.6" r="3.2" /><path d="M1 20c0-4 3-6.7 7-6.7s7 2.7 7 6.7zM16.6 20c0-2.5-.7-4.5-2.1-6 .8-.4 1.6-.6 2.6-.6 3.4 0 5.9 2.4 5.9 6.6z" /></>
    case "shelf":
      return <><rect x="2.6" y="3.4" width="3.2" height="15.4" rx=".7" /><rect x="6.7" y="5.4" width="2.5" height="13.4" rx=".7" /><rect x="10.1" y="2.8" width="3.6" height="16" rx=".7" /><rect x="15.2" y="4.2" width="3" height="15" rx=".7" transform="rotate(-11 16.7 18.8)" /><rect x="1.4" y="19.8" width="21.2" height="2.2" rx="1" /></>
    case "crown":
      return <><path d="M3.4 17.6 1.6 6.8l5.8 4L12 3.4l4.6 7.4 5.8-4-1.8 10.8z" /><rect x="3.4" y="19" width="17.2" height="2.4" rx="1" /></>
    case "party":
      return <><path d="M12 1v4" {...line} strokeWidth={1.6} /><circle cx="12" cy="13.4" r="8.6" /><path d="M3.8 11h16.4M3.8 15.8h16.4M12 4.8v17.2M8.3 5.8c-2 4.6-2 10.6 0 15.2M15.7 5.8c2 4.6 2 10.6 0 15.2" {...line} stroke={cut} strokeWidth={1.1} /></>
    case "skull":
      return <><path d="M12 2.2c-5.2 0-8.9 3.5-8.9 8.4 0 2.9 1.3 4.9 3.1 6.1v2.8c0 .9.7 1.6 1.6 1.6h8.4c.9 0 1.6-.7 1.6-1.6v-2.8c1.8-1.2 3.1-3.2 3.1-6.1 0-4.9-3.7-8.4-8.9-8.4z" /><g fill={cut}><circle cx="8.5" cy="11.2" r="2.3" /><circle cx="15.5" cy="11.2" r="2.3" /><path d="m12 14 1.3 2.4h-2.6z" /></g></>
    case "phoenix":
      return <><path d="M13 1.4c.4 3.6 6.6 6.4 6.6 12.6a7.6 7.6 0 0 1-15.2.2c0-2.8 1.4-4.8 2.8-6.3.2 1.6.9 2.6 1.9 3.1-.2-3.8 1.1-7.4 3.9-9.6z" /><path d="M12.1 20.2c-1.8 0-3.1-1.2-3.1-3 0-1.9 1.8-2.8 2.7-4.7 1.7 1.4 3.4 2.8 3.4 4.8 0 1.7-1.3 2.9-3 2.9z" fill={cut} /></>
    case "firework":
      return <><path d="M12 8.4V3M12 15.6V21M8.4 12H3M15.6 12H21M9.5 9.5 5.8 5.8M14.5 9.5l3.7-3.7M9.5 14.5l-3.7 3.7M14.5 14.5l3.7 3.7" {...line} strokeWidth={2.1} /><circle cx="12" cy="12" r="1.7" /><circle cx="8.4" cy="2.6" r="1" /><circle cx="21.4" cy="8.4" r="1" /><circle cx="2.6" cy="15.6" r="1" /><circle cx="15.6" cy="21.4" r="1" /></>
  }
}
