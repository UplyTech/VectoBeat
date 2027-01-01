/** All calls. */
import type { PageText } from "@/lib/ui-language-server"
import { CodeBlock } from "@/components/site/code-block"
import { API_BASE, ENDPOINTS } from "../reference"
import { Section, Code } from "./section"

export const CallsChapter = ({ calls, paragraph, text, answer }: {
  calls: { id: string; title: string }
  paragraph: "mt-4 max-w-[62ch] text-lg leading-relaxed text-foreground/75"
  text: PageText
  answer: (status: string) => string
}) => (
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
)
