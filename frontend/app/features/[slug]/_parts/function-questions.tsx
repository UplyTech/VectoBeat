/** What people ask. */
import type { PageText } from "@/lib/ui-language-server"
import { Plus } from "lucide-react"
import { Head } from "@/components/site/blocks"

export const FunctionQuestions = ({ text, questions }: { text: PageText; questions: { q: string; a: string }[] }) => (
  <section className="wrap grid gap-x-16 gap-y-8 py-20 md:py-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
    <Head title={text({ en: "People ask", de: "Wird oft gefragt" })} />
    <div className="space-y-3">
      {questions.map(({ q, a }) => (
        <details key={q} className="group bg-card">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 px-5 py-4 text-xl font-semibold hover:text-primary sm:px-7 [&::-webkit-details-marker]:hidden">
            {q}
            <Plus aria-hidden size={24} className="shrink-0 text-primary transition-transform group-open:rotate-45" />
          </summary>
          <p className="max-w-[60ch] px-5 pb-6 text-lg leading-relaxed text-foreground/85 sm:px-7">{a}</p>
        </details>
      ))}
    </div>
  </section>
)
