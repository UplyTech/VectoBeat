import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { CodeBlock } from "@/components/site/code-block"
import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import { JS_EXAMPLE, PYTHON_EXAMPLE } from "./reference"
import { StartChapter } from "./_parts/start-chapter"
import { CallsChapter } from "./_parts/calls-chapter"
import { Section } from "./_parts/section"
import { ErrorsChapter } from "./_parts/errors-chapter"
import { WebhookChapter } from "./_parts/webhook-chapter"

export default async function DeveloperPage() {
  const text = await getText()
  const answer = (status: string) => text({ en: `Answer, status ${status}`, de: `Antwort, Status ${status}` })
  const paragraph = "mt-4 max-w-[62ch] text-lg leading-relaxed text-foreground/75"
  const sections = [
    { id: "start", title: text({ en: "Get started", de: "Loslegen" }) },
    { id: "calls", title: text({ en: "All calls", de: "Alle Anfragen" }) },
    { id: "examples", title: text({ en: "In your code", de: "In deinem Code" }) },
    { id: "errors", title: text({ en: "Errors and limits", de: "Fehler und Grenzen" }) },
    { id: "webhooks", title: "Webhooks" },
  ]
  const [start, calls, examples, errors, webhooks] = sections
  const steps = text({
    en: [
      "Open the Control Panel, choose your server and go to “API keys”.",
      "Give the token a name, tick what it may do and generate it. You see it only once, so save it right away.",
      "Send it with every call in the Authorization header.",
    ],
    de: [
      "Öffne das Control Panel, wähle deinen Server und geh zu „API-Schlüssel“.",
      "Gib dem Schlüssel einen Namen, hake an, was er darf, und erstelle ihn. Du siehst ihn nur einmal, also speichere ihn gleich.",
      "Schick ihn bei jeder Anfrage im Header Authorization mit.",
    ],
  })
  const scopes = text({
    en: [
      ["queue.read", "Read the queue and the history"],
      ["queue.write", "Add and remove songs, control the player"],
      ["integrations.manage", "Send a test event to your webhook"],
    ],
    de: [
      ["queue.read", "Warteschlange und Verlauf lesen"],
      ["queue.write", "Lieder hinzufügen und entfernen, den Player steuern"],
      ["integrations.manage", "Ein Testereignis an deinen Webhook schicken"],
    ],
  })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="desk" form="split"
          title={text({ en: "Control the music from your code.", de: "Steuere die Musik aus deinem Code." })}
          intro={text({
            en: "Read the queue, add songs and get a message when something happens on your server. The API is part of Pro and Enterprise.",
            de: "Lies die Warteschlange, füge Lieder hinzu und bekomm eine Nachricht, wenn auf deinem Server etwas passiert. Die API gehört zu Pro und Enterprise.",
          })}
          actions={
            <Link href="/control-panel?view=api" className="btn btn-lg btn-flow">
              {text({ en: "Create a token", de: "Schlüssel erstellen" })}
            </Link>
          }
        />
        <div className="wrap grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_220px]">
          <nav aria-label={text({ en: "On this page", de: "Auf dieser Seite" })} className="lg:sticky lg:top-28 lg:order-2 lg:self-start">
            <ul className="flex flex-wrap gap-x-6 border-y border-border py-1 lg:block lg:border-y-0 lg:border-l lg:py-0">
              {sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="flex min-h-11 items-center text-foreground/65 hover:text-foreground lg:pl-4">
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            <StartChapter start={start} steps={steps} text={text} paragraph={paragraph} scopes={scopes} />

            <CallsChapter calls={calls} paragraph={paragraph} text={text} answer={answer} />

            <Section {...examples}>
              <p className={paragraph}>{text({ en: "Both examples add a song and then read the queue. You do not need a package from us.", de: "Beide Beispiele fügen ein Lied hinzu und lesen dann die Warteschlange. Ein Paket von uns brauchst du nicht." })}</p>
              <CodeBlock className="mt-6" title={text({ en: "JavaScript, Node.js 18 or newer", de: "JavaScript, ab Node.js 18" })} code={JS_EXAMPLE} />
              <CodeBlock className="mt-6" title={text({ en: "Python with requests", de: "Python mit requests" })} code={PYTHON_EXAMPLE} />
            </Section>

            <ErrorsChapter errors={errors} paragraph={paragraph} text={text} answer={answer} />

            <WebhookChapter webhooks={webhooks} paragraph={paragraph} text={text} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
