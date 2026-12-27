import type { RecordId } from "@/lib/community/achievements"
import { RECORDS } from "@/lib/community/achievements"
import type { ShelfSong } from "@/lib/community/profile-words"

const SLEEVES = [["#e8740c", "#2a1156"], ["#2a1156", "#ffb07a"], ["#f1e4cf", "#c0392b"], ["#0f6b66", "#f6d9a8"], ["#8c1f3d", "#ffb9a0"], ["#20345f", "#ff9a3c"], ["#d9a520", "#3a1505"], ["#4b2a86", "#8ff0d0"]]
const sum = (text: string) => [...text].reduce((total, letter) => (total * 31 + letter.charCodeAt(0)) % 9973, 7)

/** A front for every song, drawn from its title. Real covers would tell their source who looks at this page. */
export function SleeveFront({ song, className }: { song: ShelfSong; className?: string }) {
  const seed = sum(`${song.title}${song.artist}`)
  const [ground, paint] = SLEEVES[seed % SLEEVES.length]
  const form = Math.floor(seed / 8) % 5
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <rect width="100" height="100" fill={ground} />
      {form === 0 && <><circle cx="62" cy="58" r="30" fill={paint} /><path d="M0 74h100" stroke={ground} strokeWidth="7" /></>}
      {form === 1 && [0, 1, 2, 3, 4].map((line) => <path key={line} d={`M-5 ${26 + line * 15}q26 -20 55 0t55 0`} fill="none" stroke={paint} strokeWidth="6" />)}
      {form === 2 && [40, 29, 18, 7].map((radius, index) => <circle key={radius} cx="50" cy="50" r={radius} fill={index % 2 ? ground : paint} />)}
      {form === 3 && <path d="M12 88 50 16l38 72zM32 88 50 54l18 34z" fill={paint} fillRule="evenodd" />}
      {form === 4 && [0, 1, 2, 3, 4, 5].map((bar) => <rect key={bar} x={12 + bar * 13} y={78 - ((seed >> bar) % 6) * 10} width="9" height={10 + ((seed >> bar) % 6) * 10} fill={paint} />)}
      <path d="M0 0h3v100H0z" fill="#000" opacity=".25" />
    </svg>
  )
}

/** The disc that looks out of a sleeve, in the look the person has chosen. */
export function Disc({ record, className }: { record: RecordId; className?: string }) {
  const { disc, groove, label } = RECORDS[record]
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <circle cx="50" cy="50" r="49" fill={disc} />
      {[44, 40, 36, 32, 28, 24].map((radius) => <circle key={radius} cx="50" cy="50" r={radius} fill="none" stroke={groove} strokeWidth="1" />)}
      <path d="M50 50 14 18A49 49 0 0 1 30 5zM50 50l36 32a49 49 0 0 1-16 13z" fill="#fff" opacity=".16" />
      <circle cx="50" cy="50" r="18" fill={label[0]} /><circle cx="50" cy="50" r="12" fill={label[1]} /><circle cx="50" cy="50" r="2.4" fill="#0b0a0d" />
    </svg>
  )
}

export function Shelf({ songs, record }: { songs: ShelfSong[]; record: RecordId }) {
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
      {songs.map((song, index) => (
        <li key={`${song.title}${index}`} className="group min-w-0">
          <div className="border-b-[8px] border-[#4a2d18]">
            <div className="relative w-[78%]">
              <Disc record={record} className="absolute inset-y-[3%] left-[24%] h-[94%] w-[94%] transition-transform duration-500 group-hover:translate-x-[10%]" />
              <SleeveFront song={song} className="relative block w-full shadow-[4px_0_10px_rgba(0,0,0,.5)]" />
            </div>
          </div>
          <p className="mt-3 line-clamp-2 break-words font-semibold leading-snug">{song.title}</p>
          {song.artist && <p className="truncate text-foreground/65">{song.artist}</p>}
        </li>
      ))}
    </ul>
  )
}
