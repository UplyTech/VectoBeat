"use client"

import { T } from "@/components/site/t"
import { ViewHeader } from "@/components/panel/ui"
import type { PanelLook } from "@/lib/support/access"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { BackLink, Heading, State, useTeamData } from "./parts"

/** What the owner of a server lets us see for a while. Nothing can be changed here. */
export function PanelLookPage({ id }: { id: string }) {
  const text = useText()
  const locale = useLocale()
  const { data, failed, reload } = useTeamData<PanelLook>(`/api/team/tickets/${id}/access`)
  const yes = text({ en: "yes", de: "ja" })
  const no = text({ en: "no", de: "nein" })
  return (
    <>
      <BackLink href={`/control-panel/admin/tickets/${id}`}>{text({ en: "Back to the ticket", de: "Zurück zum Ticket" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>
        {data && (
          <>
            <ViewHeader
              title={data.server}
              intro={text({
                en: `You may look until ${new Date(data.until).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}. The owner sees when you were here. Plan: ${MEMBERSHIP_TIERS[data.tier].name}.`,
                de: `Du darfst bis ${new Date(data.until).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })} hineinsehen. Der Besitzer sieht, wann du hier warst. Plan: ${MEMBERSHIP_TIERS[data.tier].name}.`,
              })}
            />
            <Heading>{text({ en: "What the bot is doing", de: "Was der Bot gerade macht" })}</Heading>
            {data.player ? (
              <Rows
                rows={[
                  [text({ en: "In a voice channel", de: "In einem Sprachkanal" }), data.player.connected ? (data.player.channels.find((channel) => channel.here)?.name ?? yes) : no],
                  [text({ en: "Playing", de: "Läuft" }), data.player.playing ? `${data.player.playing}${data.player.paused ? text({ en: ", paused", de: ", pausiert" }) : ""}` : no],
                  [text({ en: "Volume", de: "Lautstärke" }), `${data.player.volume} %`],
                  [text({ en: "Songs in the queue", de: "Lieder in der Warteschlange" }), String(data.player.queue)],
                  [text({ en: "Repeat", de: "Wiederholen" }), data.player.loop === "off" ? no : data.player.loop],
                  [text({ en: "DJ roles", de: "DJ-Rollen" }), data.djRoles.join(", ") || text({ en: "none", de: "keine" })],
                ]}
              />
            ) : (
              <p className="text-foreground/70">{text({ en: "The bot does not answer for this server.", de: "Der Bot antwortet für diesen Server nicht." })}</p>
            )}
            {data.settings.map((group) => (
              <section key={group.title} className="mt-10">
                <Heading><T>{group.title}</T></Heading>
                <Rows rows={group.options.map((option) => [<T key="t">{option.label}</T>, option.value === true ? yes : option.value === false ? no : option.value === null ? text({ en: "empty", de: "leer" }) : typeof option.value === "string" ? <T key="v">{option.value}</T> : String(option.value)])} />
              </section>
            ))}
          </>
        )}
      </State>
    </>
  )
}

const Rows = ({ rows }: { rows: Array<[React.ReactNode, React.ReactNode]> }) => (
  <dl className="max-w-3xl">
    {rows.map(([name, value], index) => (
      <div key={index} className="grid gap-x-8 border-t border-border/70 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <dt className="text-foreground/65">{name}</dt>
        <dd className="break-words">{value}</dd>
      </div>
    ))}
  </dl>
)
