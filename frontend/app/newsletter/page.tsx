import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { buildPageMetadata } from "@/lib/seo"

// Landing page of the links in newsletter mails. The token comes in the URL;
// the change itself needs the button (POST), so link scanners in mail
// programs do not confirm or unsubscribe by opening the link.
export const metadata = {
  ...buildPageMetadata({
    title: "Newsletter | VectoBeat",
    description: "Newsletter bestätigen oder abmelden.",
    path: "/newsletter",
    noindex: true,
  }),
  // The URL carries a token; do not send it to other sites.
  referrer: "no-referrer" as const,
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

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="w-full px-4 pt-32 pb-20">
        <div className="mx-auto max-w-xl rounded-xl border border-border/50 bg-card/40 p-8">
          <h1 className="text-3xl font-bold mb-4">Newsletter</h1>
          {message ? (
            <div className="space-y-3" role="status">
              <p lang="de">{message.de}</p>
              <p lang="en" className="text-foreground/70">{message.en}</p>
            </div>
          ) : form ? (
            <form method="post" action={form.endpoint} className="space-y-4">
              <input type="hidden" name="token" value={token} />
              <p lang="de">Ein Klick genügt.</p>
              <p lang="en" className="text-foreground/70">One click is enough.</p>
              <button
                type="submit"
                className="px-4 py-3 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
              >
                <span lang="de">{form.de}</span>
                <span className="sr-only"> / </span>
                <span lang="en" className="block text-xs font-normal opacity-80">{form.en}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p lang="de">Diese Seite öffnest du über den Link in einer Newsletter-Mail.</p>
              <p lang="en" className="text-foreground/70">Open this page through the link in a newsletter mail.</p>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
