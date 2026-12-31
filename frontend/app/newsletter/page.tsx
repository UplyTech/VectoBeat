import { NewsletterSignup } from "@/components/newsletter-signup"
import { getText } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { buildPageMetadata } from "@/lib/seo"

// Landing page of the links in newsletter mails. The token comes in the URL;
// the change itself needs the button (POST), so link scanners in mail
// programs do not confirm or unsubscribe by opening the link.
export async function generateMetadata() {
  const text = await getText()
  return {
    ...buildPageMetadata({
      title: "Newsletter | VectoBeat",
      description: text({ en: "Confirm or cancel the newsletter.", de: "Newsletter bestätigen oder abbestellen." }),
      path: "/newsletter",
      noindex: true,
      language: text.language,
    }),
    // The URL carries a token; do not send it to other sites.
    referrer: "no-referrer" as const,
  }
}

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ""

const STATUS_TEXT: Record<string, { de: string; en: string }> = {
  confirmed: {
    de: "Danke, dein Newsletter ist bestätigt. Abmelden kannst du dich jederzeit über den Link in jeder Ausgabe.",
    en: "Thanks, your newsletter sign-up is confirmed. Every issue has a link to unsubscribe.",
  },
  unsubscribed: {
    de: "Du bist abgemeldet. Wir haben deine Adresse aus der Newsletter-Liste gelöscht.",
    en: "You are unsubscribed. We deleted your address from the newsletter list.",
  },
  invalid: {
    de: "Der Link ist ungültig oder abgelaufen. Trag dich bei Bedarf im Blog neu ein.",
    en: "The link is invalid or has expired. Sign up again on the blog if you like.",
  },
}

export default async function NewsletterPage({ searchParams }: PageProps) {
  const params = await searchParams
  const status = single(params.status)
  const action = single(params.action)
  const token = single(params.token)
  const message = STATUS_TEXT[status]
  const form =
    !message && token && (action === "confirm" || action === "unsubscribe")
      ? action === "confirm"
        ? { endpoint: "/api/newsletter/confirm", de: "Newsletter bestätigen", en: "Confirm newsletter" }
        : { endpoint: "/api/newsletter/unsubscribe", de: "Vom Newsletter abmelden", en: "Unsubscribe from the newsletter" }
      : null

  const text = await getText()

  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="mail" form="split"
          title="Newsletter"
          intro={text({ en: "On Fridays one mail with the new articles. When there are none, no mail comes.", de: "Freitags eine Mail mit den neuen Artikeln. Gab es keine, kommt auch keine Mail." })}
        />
        <div className="wrap pb-10">
          {message ? (
            <p role="status" className="max-w-[60ch] text-xl">{text(message)}</p>
          ) : form ? (
            <form method="post" action={form.endpoint}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="btn btn-lg btn-flow">
                {text(form)}
              </button>
            </form>
          ) : (
            <NewsletterSignup />
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
