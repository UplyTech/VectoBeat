/** Songs used in every example. All of them are invented. */
export const EXAMPLE_SONGS = [
  { title: "Rooftop Static", by: "Mila", length: "2:54" },
  { title: "Low Tide", by: "Kaya", length: "2:21" },
  { title: "Last Train Home", by: "Jonas", length: "3:23" },
  { title: "Paper Lanterns", by: "Noah", length: "4:02" },
]

export function QueueList({ songs = EXAMPLE_SONGS }: { songs?: typeof EXAMPLE_SONGS }) {
  return (
    <ol className="space-y-1.5">
      {songs.map((song, i) => (
        <li key={song.title} className="flex items-baseline gap-3">
          <span className="w-4 tabular-nums text-white/45">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{song.title}</span>
          <span className="text-white/50">{song.by}</span>
          <span className="tabular-nums text-white/50">{song.length}</span>
        </li>
      ))}
    </ol>
  )
}
