import Link from "next/link"
import { Notice, PlainPage } from "@/components/members/plain-page"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

// Target of the links in the mails. The change itself needs the button, so programs that open every link change nothing.
export async function generateMetadata() {
  const text = await getText()
  return { ...buildPageMetadata({ title: text({ en: "Mails | VectoBeat", de: "E-Mails | VectoBeat" }), description: text({ en: "Switch off a mail from the community.", de: "Eine Mail aus der Community abbestellen." }), path: "/community/mails", noindex: true, language: text.language }), referrer: "no-referrer" as const }
}

export default async function CommunityMailsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [text, params] = await Promise.all([getText(), searchParams])
  const token = typeof params.token === "string" ? params.token : ""
  const kind = params.kind === "ideas" ? "ideas" : "replies"
  const forum = <Link href="/forum" className="btn btn-line">{text({ en: "To the forum", de: "Zum Forum" })}</Link>
  return (
    <PlainPage>
      {params.status === "off" ? (
        <Notice title={text({ en: "Switched off", de: "Abbestellt" })} action={forum}>{text({ en: "You get no more mails of this kind.", de: "Du bekommst keine Mails dieser Art mehr." })}</Notice>
      ) : token && !params.status ? (
        <Notice
          title={kind === "ideas" ? text({ en: "No more mails about your ideas?", de: "Keine Mails mehr zu deinen Ideen?" }) : text({ en: "No more mails about answers?", de: "Keine Mails mehr bei Antworten?" })}
          action={
            <form method="post" action={`/api/community/mails?kind=${kind}`}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="btn btn-lg btn-flow">{text({ en: "Switch off", de: "Abbestellen" })}</button>
            </form>
          }
        />
      ) : (
        <Notice title={text({ en: "This link is no longer valid", de: "Dieser Link gilt nicht mehr" })} action={forum}>{text({ en: "In your profile you see which mails are on.", de: "In deinem Profil siehst du, welche Mails an sind." })}</Notice>
      )}
    </PlainPage>
  )
}
