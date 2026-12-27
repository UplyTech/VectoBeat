"use client"

import { Numbers } from "@/components/admin/numbers"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, State, useTeamData } from "../parts"

type Learned = { stats: { trackCount: number; relationCount: number; logCount: number; topGenres: Array<{ genre: string; count: number }> } | null; logs: Array<{ id: string; event: string; details: string; createdAt: string }> }

export function AutoQueueTool() {
  const text = useText()
  const locale = useLocale()
  const { data, failed, reload } = useTeamData<Learned>("/api/admin/auto-queue")
  const most = Math.max(1, ...(data?.stats?.topGenres ?? []).map((genre) => genre.count))
  return (
    <>
      <AreaHeader area="autoqueue" />
      <State data={data} failed={failed} onRetry={reload}>
        <Numbers
          items={[
            { label: text({ en: "Songs he knows", de: "Lieder, die er kennt" }), value: data?.stats?.trackCount ?? 0 },
            { label: text({ en: "Songs that fit together", de: "Lieder, die zusammenpassen" }), value: data?.stats?.relationCount ?? 0 },
          ]}
        />
        {Boolean(data?.stats?.topGenres.length) && (
          <>
            <Heading>{text({ en: "Most common styles", de: "Häufigste Stile" })}</Heading>
            <ul className="grid max-w-xl gap-3">
              {data?.stats?.topGenres.map((genre) => (
                <li key={genre.genre} className="grid grid-cols-[8rem_minmax(0,1fr)_auto] items-center gap-4">
                  <span className="truncate">{genre.genre || text({ en: "unknown", de: "unbekannt" })}</span>
                  <span className="h-2 rounded-full bg-foreground/10"><span className="block h-2 rounded-full bg-primary" style={{ width: `${(genre.count / most) * 100}%` }} /></span>
                  <span className="tabular-nums text-foreground/65">{genre.count.toLocaleString(locale)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <Heading>{text({ en: "Learned last", de: "Zuletzt gelernt" })}</Heading>
        {data?.logs.length === 0 && <p className="text-foreground/65">{text({ en: "Nothing yet. He learns while music is playing.", de: "Noch nichts. Er lernt, während Musik läuft." })}</p>}
        <ul>{data?.logs.map((log) => <Line key={log.id} title={log.details}><Ago at={log.createdAt} /></Line>)}</ul>
      </State>
    </>
  )
}
