/** How to begin. */
import type { PageText } from "@/lib/ui-language-server"
import { CodeBlock } from "@/components/site/code-block"
import { ENDPOINTS } from "../reference"
import { Section, Code } from "./section"

export const StartChapter = ({ start, steps, text, paragraph, scopes }: {
  start: { id: string; title: string }
  steps: string[]
  text: PageText
  paragraph: "mt-4 max-w-[62ch] text-lg leading-relaxed text-foreground/75"
  scopes: string[][]
}) => (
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
)
