/** Code in a sentence and the frame of a chapter. */
import type { ReactNode } from "react"

export const Code = ({ children }: { children: ReactNode }) => <code className="break-words font-mono text-[0.9em] text-primary">{children}</code>

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border py-14 first:border-t-0 first:pt-0">
      <h2 className="text-4xl font-extrabold sm:text-5xl">{title}</h2>
      {children}
    </section>
  )
}
