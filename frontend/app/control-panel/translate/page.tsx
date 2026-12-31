import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Workspace } from "@/components/translate/workspace"
import { orEmpty } from "@/lib/community/core"
import { languagesOf, rewardOf } from "@/lib/community/translators"
import { getViewer } from "@/lib/community/viewer"
import { isNamed, progress } from "@/lib/translations"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata(): Promise<Metadata> {
  const text = await getText()
  return { title: text({ en: "Translate", de: "Übersetzen" }), robots: { index: false, follow: false } }
}

/** For translators that the team has taken in, and for the team itself. Everybody else can suggest and sign up on /translate. */
export default async function TranslateWorkspace({ searchParams }: { searchParams: Promise<{ language?: string }> }) {
  const [viewer, { language }] = await Promise.all([getViewer(), searchParams])
  if (!viewer) redirect(`/login?next=${encodeURIComponent("/control-panel/translate")}`)
  const own: string[] = await orEmpty((async () => languagesOf(viewer.id, viewer.role))(), [])
  const [all, reward, named] = await Promise.all([
    own.length ? orEmpty((async () => progress())(), []) : [],
    orEmpty((async () => rewardOf(viewer.id))(), { texts: 0, days: 0 }),
    orEmpty((async () => isNamed(viewer.id))(), false),
  ])
  const languages = all.filter((entry) => own.includes(entry.code))
  if (!languages.length) redirect("/translate#join")
  const servers = (viewer.user?.guilds ?? []).filter((guild) => guild.isAdmin).map(({ id, name }) => ({ id, name }))
  return <Workspace languages={languages} start={language ?? null} reward={reward} named={named} servers={servers} person={{ name: viewer.name, avatarUrl: viewer.user?.avatarUrl ?? null }} />
}
