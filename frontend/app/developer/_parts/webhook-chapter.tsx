/** Events that are sent out. */
import type { PageText } from "@/lib/ui-language-server"
import { CodeBlock } from "@/components/site/code-block"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { VERIFY_JS, VERIFY_PYTHON, WEBHOOK_EVENTS, WEBHOOK_EXAMPLE } from "../reference"
import { Section, Code } from "./section"

export const WebhookChapter = ({ webhooks, paragraph, text }: {
  webhooks: { id: string; title: string }
  paragraph: "mt-4 max-w-[62ch] text-lg leading-relaxed text-foreground/75"
  text: PageText
}) => (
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
)
