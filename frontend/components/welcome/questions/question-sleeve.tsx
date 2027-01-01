"use client"

/** One question on its sleeve. */
import type { RefObject, FormEvent, ReactNode } from "react"
import { Progress } from "../parts"
import { useText } from "@/lib/ui-language"
import { QUESTIONS } from "@/lib/welcome"

export const QuestionSleeve = ({ next, saving, motion, step, heading, question, problem, answered, last, skip, back }: {
  next: (event: FormEvent) => void
  saving: boolean
  motion: { out: boolean; back: boolean } | null
  step: number
  heading: RefObject<HTMLHeadingElement | null>
  question: { title: string; note: string; body: ReactNode }
  problem: { step: number; words: string } | null
  answered: boolean
  last: boolean
  skip: () => void
  back: () => void
}) => {
  const text = useText()

  return (
    <form onSubmit={next} aria-busy={saving} data-motion={motion ? `${motion.out ? "out" : "in"}${motion.back ? "-back" : ""}` : undefined} className="sleeve relative rounded-2xl border border-border bg-card p-5 shadow-[0_30px_80px_-30px_#000] sm:p-9">
      <Progress step={step} total={QUESTIONS} label={text({ en: `Question ${step + 1} of ${QUESTIONS}`, de: `Frage ${step + 1} von ${QUESTIONS}` })} />
      <h1 id="welcome-question" ref={heading} tabIndex={-1} className="mt-6 text-3xl font-extrabold outline-none sm:text-5xl">
        {question.title}
      </h1>
      <p id="welcome-note" className="mt-3 max-w-[56ch] text-[17px] text-foreground/75">
        {question.note}
      </p>
      <div role="group" aria-labelledby="welcome-question" aria-describedby="welcome-note" className="mt-7">
        {question.body}
      </div>
      {problem?.step === step && (
        <p role="alert" className="mt-5 text-amber-300">
          {problem.words}
        </p>
      )}
      {/* In reading order "next" comes first, because it is what most people want. */}
      <div className="mt-8 flex flex-row-reverse flex-wrap items-center justify-between gap-3">
        <span className="flex flex-row-reverse flex-wrap gap-2 max-sm:w-full">
          <button type="submit" disabled={!answered || saving} className="btn btn-lg btn-flow disabled:opacity-45 disabled:hover:transform-none max-sm:flex-1">
            {saving ? text({ en: "Saving …", de: "Wird gespeichert …" }) : last ? text({ en: "Save", de: "Speichern" }) : text({ en: "Next", de: "Weiter" })}
          </button>
          <button type="button" onClick={skip} disabled={saving} className="btn btn-lg btn-line max-sm:flex-1">
            {text({ en: "Skip", de: "Auslassen" })}
          </button>
        </span>
        {step > 0 && (
          <button type="button" onClick={back} disabled={saving} className="btn btn-lg btn-quiet max-sm:w-full">
            {text({ en: "Back", de: "Zurück" })}
          </button>
        )}
      </div>
    </form>
  )
}
