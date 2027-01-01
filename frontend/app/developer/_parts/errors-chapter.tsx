/** What errors mean. */
import type { PageText } from "@/lib/ui-language-server"
import { CodeBlock } from "@/components/site/code-block"
import { ERRORS, ERROR_EXAMPLE } from "../reference"
import { Section, Code } from "./section"

export const ErrorsChapter = ({ errors, paragraph, text, answer }: {
  errors: { id: string; title: string }
  paragraph: "mt-4 max-w-[62ch] text-lg leading-relaxed text-foreground/75"
  text: PageText
  answer: (status: string) => string
}) => (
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
)
