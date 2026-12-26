import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { ContactSections } from "@/components/contact-sections"
import { SupportDeskPanel } from "@/components/support-desk"
import { FAQ_GROUPS } from "@/lib/faq"
import Link from "next/link"

export default function SupportDeskPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <section className="relative w-full px-4 border-b border-border overflow-hidden pt-32 pb-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-16 right-10 w-72 h-72 bg-primary/20 rounded-full blur-3xl opacity-30" />
        </div>
        <div className="relative max-w-6xl mx-auto text-center space-y-4">
          <p className="text-xs uppercase tracking-[0.3em] text-primary/70">Support Desk</p>
          <h1 className="text-5xl md:text-6xl font-bold">We’re here to help</h1>
          <p className="text-foreground/70 text-lg">
            Submit new tickets, track existing cases, or escalate incidents. We usually reply within 2 working days; requests about paid plans are answered first.
          </p>
        </div>
      </section>

      <section className="w-full px-4 py-20">
        <div className="max-w-6xl mx-auto space-y-12">
          <SupportDeskPanel />

          <div className="grid gap-4 md:grid-cols-3 text-sm">
            {[
              {
                title: "Status & uptime",
                body: "See live latency and uptime of the bot.",
                href: "/stats",
              },
              {
                title: "Security updates",
                body: "Read which vulnerabilities we have closed.",
                href: "/security-patches",
              },
              {
                title: "Privacy & data",
                body: "Understand how we handle user data during support.",
                href: "/privacy",
              },
            ].map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="rounded-lg border border-border/50 bg-card/30 p-4 hover:border-primary/40 transition-colors"
              >
                <p className="text-sm font-semibold text-primary">{card.title}</p>
                <p className="text-foreground/70 mt-2">{card.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <ContactSections />

      <section id="faq" className="scroll-mt-16 w-full py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl font-bold mb-12 text-center">Frequently asked questions</h2>
          <div className="space-y-4">
            {FAQ_GROUPS.flatMap((group) => group.items).map((item) => (
              <details key={item.question} className="group rounded-lg border border-border/50 bg-card/30 p-4 cursor-pointer">
                <summary className="font-semibold flex justify-between items-center gap-4">
                  {item.question}
                  <span className="text-primary group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <p className="text-foreground/70 mt-4">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
