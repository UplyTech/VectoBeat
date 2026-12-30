import type { ReactNode } from "react"
import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { CodeBlock } from "@/components/site/code-block"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { API_BASE, ENDPOINTS, ERRORS, ERROR_EXAMPLE, JS_EXAMPLE, PYTHON_EXAMPLE, VERIFY_JS, VERIFY_PYTHON, WEBHOOK_EVENTS, WEBHOOK_EXAMPLE } from "./reference"

const Code = ({ children }: { children: ReactNode }) => <code className="break-words font-mono text-[0.9em] text-primary">{children}</code>

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border py-14 first:border-t-0 first:pt-0">
      <h2 className="text-4xl font-extrabold sm:text-5xl">{title}</h2>
      {children}
    </section>
  )
}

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
            <Section {...start}>
              <ol className="mt-6 grid gap-4">
                {steps.map((step, index) => (
                  <li key={step} className="grid grid-cols-[36px_minmax(0,1fr)] text-lg leading-relaxed text-foreground/75">
                    <span className="font-display text-2xl font-extrabold text-primary">{index + 1}</span>
                    <span className="max-w-[60ch]">{step}</span>
                  </li>
                ))}
              </ol>
              <CodeBlock className="mt-8" title={text({ en: "Your first call", de: "Deine erste Anfrage" })} code={`export VECTOBEAT_TOKEN="vb_..."\n\n${ENDPOINTS[0].curl}`} />
              <p className={paragraph}>
                {text({
                  en: "A token belongs to exactly one server, so you never have to send a server ID. Use it only in programs that run on your own machine or server. Anyone who can read it in a website or an app can control your music.",
                  de: "Ein Schlüssel gehört zu genau einem Server, deshalb musst du nie eine Server-ID mitschicken. Benutze ihn nur in Programmen, die auf deinem eigenen Rechner oder Server laufen. Wer ihn in einer Website oder App lesen kann, kann deine Musik steuern.",
                })}
              </p>
              <h3 className="mt-10 text-2xl font-bold">{text({ en: "What a token may do", de: "Was ein Schlüssel darf" })}</h3>
              <dl className="mt-4 border-t border-border">
                {scopes.map(([scope, meaning]) => (
                  <div key={scope} className="grid gap-x-6 gap-y-1 border-b border-border py-3 sm:grid-cols-[220px_minmax(0,1fr)]">
                    <dt>
                      <Code>{scope}</Code>
                    </dt>
                    <dd className="text-foreground/75">{meaning}</dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section {...calls}>
              <p className={paragraph}>
                {text({ en: "You send and get JSON. All addresses start with ", de: "Du schickst und bekommst JSON. Alle Adressen beginnen mit " })}
                <Code>{API_BASE}</Code>
              </p>
              {ENDPOINTS.map((endpoint) => (
                <article key={endpoint.id} id={endpoint.id} className="scroll-mt-24 pt-12">
                  <h3 className="break-words font-mono text-xl font-semibold sm:text-2xl">
                    <span className="text-primary">{endpoint.method}</span> {endpoint.path}
                  </h3>
                  <p className="mt-3 max-w-[62ch] text-lg leading-relaxed text-foreground/75">{text(endpoint.body)}</p>
                  <p className="mt-2 text-foreground/65">
                    {text({ en: "Needs ", de: "Braucht " })}
                    <Code>{endpoint.scope}</Code>
                  </p>
                  <CodeBlock className="mt-5" title="curl" code={endpoint.curl} />
                  <CodeBlock className="mt-3" title={answer(endpoint.status)} code={endpoint.answer} copy={false} />
                </article>
              ))}
            </Section>

            <Section {...examples}>
              <p className={paragraph}>{text({ en: "Both examples add a song and then read the queue. You do not need a package from us.", de: "Beide Beispiele fügen ein Lied hinzu und lesen dann die Warteschlange. Ein Paket von uns brauchst du nicht." })}</p>
              <CodeBlock className="mt-6" title={text({ en: "JavaScript, Node.js 18 or newer", de: "JavaScript, ab Node.js 18" })} code={JS_EXAMPLE} />
              <CodeBlock className="mt-6" title={text({ en: "Python with requests", de: "Python mit requests" })} code={PYTHON_EXAMPLE} />
            </Section>

            <Section {...errors}>
              <p className={paragraph}>
                {text({
                  en: "You can send 100 calls per minute with one token, and 100 per minute from one IP address. If something goes wrong, you get a code for your program and a message for people.",
                  de: "Du kannst mit einem Schlüssel 100 Anfragen pro Minute schicken, und von einer IP-Adresse ebenfalls 100 pro Minute. Geht etwas schief, bekommst du einen Code für dein Programm und eine Meldung für Menschen. Die Meldungen sind auf Englisch.",
                })}
              </p>
              <CodeBlock className="mt-6" title={answer("409")} code={ERROR_EXAMPLE} copy={false} />
              <dl className="mt-8 border-t border-border">
                {ERRORS.map((error) => (
                  <div key={error.status} className="grid grid-cols-[52px_minmax(0,1fr)] border-b border-border py-4">
                    <dt className="font-mono text-lg font-semibold">{error.status}</dt>
                    <dd>
                      <p className="text-foreground/80">{text(error.body)}</p>
                      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-base">
                        {error.codes.map((code) => (
                          <Code key={code}>{code}</Code>
                        ))}
                      </p>
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>

            <Section {...webhooks}>
              <p className={paragraph}>
                {text({
                  en: "With a webhook you do not have to ask again and again. We send a POST request to your address when something happens. In the Control Panel under “Data and events”, switch on “Send events” and enter your address and a secret. Under “Automation” you choose the events. If you choose none, you get all of them.",
                  de: "Mit einem Webhook musst du nicht immer wieder nachfragen. Wir schicken eine POST-Anfrage an deine Adresse, wenn etwas passiert. Schalte dafür im Control Panel unter „Daten und Ereignisse“ die Option „Ereignisse senden“ ein und trag deine Adresse und ein Geheimnis ein. Unter „Automatisierung“ wählst du die Ereignisse. Wählst du keins, bekommst du alle.",
                })}
              </p>
              <CodeBlock className="mt-6" title={text({ en: "What arrives", de: "Was ankommt" })} code={WEBHOOK_EXAMPLE} copy={false} />
              <p className={paragraph}>
                {text({
                  en: "ts is the time of sending in milliseconds. shardId can be null. What is in data depends on the event and on “Level of detail” in the Control Panel. The example shows “Per song and person”. With “Totals” the fields are flat, for example track_title instead of track.title. With “With trends and forecasts” there is an extra field called predictive.",
                  de: "ts ist die Sendezeit in Millisekunden. shardId kann null sein. Was in data steht, hängt vom Ereignis und von der „Genauigkeit“ im Control Panel ab. Das Beispiel zeigt „Pro Lied und Person“. Bei „Gesamtzahlen“ sind die Felder flach, zum Beispiel track_title statt track.title. Bei „Mit Trends und Prognosen“ kommt ein Feld namens predictive dazu.",
                })}
              </p>

              <h3 className="mt-12 text-2xl font-bold">{text({ en: "Events", de: "Ereignisse" })}</h3>
              <dl className="mt-4 border-t border-border">
                {WEBHOOK_EVENTS.map((event) => (
                  <div key={event.name} className="grid gap-x-6 gap-y-1 border-b border-border py-4 sm:grid-cols-[180px_minmax(0,1fr)]">
                    <dt>
                      <Code>{event.name}</Code>
                    </dt>
                    <dd>
                      <p className="text-foreground/80">{text(event.when)}</p>
                      <p className="mt-1 break-words font-mono text-sm leading-relaxed text-foreground/60">{event.data}</p>
                    </dd>
                  </div>
                ))}
              </dl>

              <h3 className="mt-12 text-2xl font-bold">{text({ en: "Check that it comes from us", de: "Prüfen, ob es von uns kommt" })}</h3>
              <p className={paragraph}>
                {text({
                  en: "If you have saved a secret, every request has the header x-vectobeat-signature. It is the HMAC-SHA256 of the raw body with your secret, written as hex. Calculate it over the body exactly as it arrives, before you parse the JSON.",
                  de: "Hast du ein Geheimnis gespeichert, trägt jede Anfrage den Header x-vectobeat-signature. Er enthält den HMAC-SHA256 des unveränderten Inhalts mit deinem Geheimnis, als Hex geschrieben. Berechne ihn über den Inhalt genau so, wie er ankommt, bevor du das JSON einliest.",
                })}
              </p>
              <CodeBlock className="mt-6" title="Node.js" code={VERIFY_JS} />
              <CodeBlock className="mt-6" title="Python" code={VERIFY_PYTHON} />

              <h3 className="mt-12 text-2xl font-bold">{text({ en: "What your address has to do", de: "Was deine Adresse tun muss" })}</h3>
              <p className={paragraph}>
                {text({
                  en: "Answer with a status from 200 to 299 within 5 seconds. We send each event once, do not try again and do not follow redirects. The address has to be reachable from the internet.",
                  de: "Antworte innerhalb von 5 Sekunden mit einem Status von 200 bis 299. Wir schicken jedes Ereignis einmal, versuchen es nicht noch einmal und folgen keinen Weiterleitungen. Die Adresse muss aus dem Internet erreichbar sein.",
                })}
              </p>
              <p className={paragraph}>
                {text({ en: "Something does not work? ", de: "Etwas klappt nicht? " })}
                <SmartLink link={LINKS.support} className="font-medium text-primary underline underline-offset-4">
                  {text({ en: "Write to us.", de: "Schreib uns." })}
                </SmartLink>
              </p>
            </Section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
