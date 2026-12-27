import Link from "next/link"
import { PlainPage, Notice } from "@/components/members/plain-page"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

// Target of the links in the mails. The change itself needs the button, so programs that open every link change nothing.
export async function generateMetadata() {
  const text = await getText()
  const title = text({ en: "News about paid plans | VectoBeat", de: "Nachricht zu den Bezahlplänen | VectoBeat" })
  return {
    ...buildPageMetadata({ title, description: text({ en: "Confirm or cancel the mail about the start of paid plans.", de: "Mail zum Start der Bezahlpläne bestätigen oder abbestellen." }), path: "/plan-notice", noindex: true, language: text.language }),
    referrer: "no-referrer" as const,
  }
}

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ""

export default async function PlanNoticePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [text, params] = await Promise.all([getText(), searchParams])
  const [status, action, token] = [single(params.status), single(params.action), single(params.token)]
  const plans = <Link href="/pricing" className="btn btn-line">{text({ en: "See the plans", de: "Pläne ansehen" })}</Link>
  const button = (endpoint: string, label: string) => (
    <form method="post" action={endpoint}>
      <input type="hidden" name="token" value={token} />
      <button type="submit" className="btn btn-lg btn-flow">{label}</button>
    </form>
  )
  return (
    <PlainPage>
      {status === "confirmed" ? (
        <Notice title={text({ en: "We will tell you", de: "Wir sagen dir Bescheid" })} action={plans}>{text({ en: "You get one mail when paid plans start. Then we delete your address.", de: "Du bekommst eine Mail, wenn die Bezahlpläne starten. Danach löschen wir deine Adresse." })}</Notice>
      ) : status === "unsubscribed" ? (
        <Notice title={text({ en: "Your address is deleted", de: "Deine Adresse ist gelöscht" })} action={plans}>{text({ en: "You get no mail about it.", de: "Du bekommst keine Mail dazu." })}</Notice>
      ) : token && action === "confirm" ? (
        <Notice title={text({ en: "Shall we tell you when it starts?", de: "Sollen wir dir Bescheid sagen, wenn es losgeht?" })} action={button("/api/plan-notice/confirm", text({ en: "Yes, tell me", de: "Ja, sagt mir Bescheid" }))}>{text({ en: "One mail when paid plans start, nothing else.", de: "Eine Mail, wenn die Bezahlpläne starten, sonst nichts." })}</Notice>
      ) : token && action === "unsubscribe" ? (
        <Notice title={text({ en: "No mail after all?", de: "Doch keine Mail?" })} action={button("/api/plan-notice/unsubscribe", text({ en: "Delete my address", de: "Meine Adresse löschen" }))} />
      ) : (
        <Notice title={text({ en: "This link is no longer valid", de: "Dieser Link gilt nicht mehr" })} action={plans}>{text({ en: "If you like, enter your address again below a plan.", de: "Wenn du magst, trag dich bei einem Plan noch einmal ein." })}</Notice>
      )}
    </PlainPage>
  )
}
