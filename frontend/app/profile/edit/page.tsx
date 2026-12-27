export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { CheckRow } from "@/components/community/check-row"
import { DiscordReplies } from "@/components/community/discord-replies"
import { ProfileEditor } from "@/components/community/profile-editor"
import { ProfileSwitch } from "@/components/community/profile-switch"
import Navigation from "@/components/navigation"
import { community, orEmpty } from "@/lib/community/core"
import { favorites, ownRecords, readDesign } from "@/lib/community/profile"
import { DEFAULT_DESIGN } from "@/lib/community/profile-words"
import { getViewer } from "@/lib/community/viewer"
import { getAccountProfileSettings, getUserPrivacy } from "@/lib/db"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({ title: text({ en: "Edit profile | VectoBeat", de: "Profil bearbeiten | VectoBeat" }), description: text({ en: "Cover, colour, record shelf and what others see.", de: "Titelbild, Farbe, Plattenregal und was andere sehen." }), path: "/profile/edit", noindex: true, language: text.language })
}

export default async function EditProfilePage() {
  const [text, viewer] = await Promise.all([getText(), getViewer()])
  if (!viewer) redirect("/login?next=/profile/edit")
  const guilds = (viewer.user?.guilds ?? []).map((guild) => guild.id)
  const [design, records, songs, privacy, settings] = await Promise.all([
    orEmpty((async () => readDesign(viewer.id, community()))(), DEFAULT_DESIGN),
    orEmpty((async () => ownRecords(viewer.id, guilds, community()))(), ["black" as const]),
    favorites(viewer.id).catch(() => null),
    getUserPrivacy(viewer.id),
    getAccountProfileSettings(viewer.id),
  ])
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="wrap max-w-5xl pb-24 pt-28 md:pt-36">
        <h1 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Your profile", de: "Dein Profil" })}</h1>
        <ProfileSwitch start={privacy.profilePublic} handle={settings.handle} />
        <ProfileEditor start={design} records={records} favorites={songs} />
        <p className="mt-8 text-lg text-foreground/75">
          {text({ en: "Name, address, text about you and links are ", de: "Name, Adresse, Text über dich und Links stehen " })}
          <Link href="/account" className="text-primary underline underline-offset-4">{text({ en: "in your account", de: "in deinem Konto" })}</Link>.
        </p>

        <section className="mt-20 max-w-2xl">
          <h2 className="text-3xl font-extrabold">{text({ en: "Your say in the community", de: "Was in der Community für dich gilt" })}</h2>
          <div className="mt-6 space-y-5 text-lg">
            <CheckRow step="mail-replies" start={Boolean(viewer.member.mailReplies)} label={text({ en: "Mail me when somebody answers my question in the forum", de: "Schreib mir eine Mail, wenn jemand auf meine Frage im Forum antwortet" })} />
            <CheckRow step="mail-ideas" start={Boolean(viewer.member.mailIdeas)} label={text({ en: "Mail me when one of my ideas is done", de: "Schreib mir eine Mail, wenn eine meiner Ideen fertig ist" })} />
            <CheckRow step="world-ranking" start={viewer.member.worldRanking} label={text({ en: "Show me in the ranking over all servers", de: "Zeig mich in der Rangliste über alle Server" })} hint={text({ en: "With your name and the number of songs you added this month. It also needs counting of your songs, which you switch on under Achievements.", de: "Mit deinem Namen und wie viele Lieder du diesen Monat hinzugefügt hast. Dafür müssen deine Lieder auch gezählt werden, das schaltest du bei den Erfolgen ein." })} />
            <CheckRow step="achievement-messages" start={viewer.member.achievementMessages} label={text({ en: "The bot may tell me about new achievements", de: "Der Bot darf mir von neuen Erfolgen erzählen" })} hint={text({ en: "Where it does that is up to the server, usually in a private message.", de: "Wo er das macht, entscheidet der Server, meistens in einer privaten Nachricht." })} />
          </div>
          <DiscordReplies start={viewer.member.discordReplies ?? "anonymous"} />
        </section>
      </main>
    </div>
  )
}
