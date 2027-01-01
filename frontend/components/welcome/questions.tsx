"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import { usePreview } from "./use-preview"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { QUESTIONS, writeDraft, type WelcomeAnswers } from "@/lib/welcome"
import { calm } from "@/lib/motion"
import { current, SLIDE_MS, KEYS, type Props } from "./questions/types"
import { questionList } from "./questions/question-list"
import { QuestionSleeve } from "./questions/question-sleeve"

export { CHANNEL_STEP, SKIP_STEP } from "./questions/types"
export type { WelcomeInfo } from "./questions/types"

export function Questions({ guildId, info, draft, problem, saving, onFinish }: Props) {
  const text = useText()
  const [step, setStep] = useState(draft.step)
  const [answers, setAnswers] = useState<WelcomeAnswers>(draft.answers)
  const [motion, setMotion] = useState<{ out: boolean; back: boolean } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const timer = useRef(0)
  const { setup, includes } = info
  const shown = { ...current(info), ...answers }
  const volume = shown.volume ?? 100
  const preview = usePreview(volume)

  useEffect(() => () => window.clearTimeout(timer.current), [])
  // The new question gets the focus, so that the keyboard goes on there and it is read out.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [step])

  const keep = (next: WelcomeAnswers, at = step) => {
    setAnswers(next)
    writeDraft(window.localStorage, guildId, { step: at, answers: next })
  }
  const pick = (change: WelcomeAnswers) => keep({ ...answers, ...change })

  const show = (next: number) => {
    preview.stop()
    if (calm()) return setStep(next)
    const back = next < step
    setMotion({ out: true, back })
    timer.current = window.setTimeout(() => {
      setStep(next)
      setMotion({ out: false, back })
      timer.current = window.setTimeout(() => setMotion(null), SLIDE_MS)
    }, SLIDE_MS)
  }
  const leave = (next: WelcomeAnswers) => {
    if (motion || saving) return
    if (step === QUESTIONS - 1) {
      keep(next)
      preview.stop()
      return onFinish(next)
    }
    keep(next, step + 1)
    window.scrollTo({ top: 0 })
    show(step + 1)
  }
  const skip = () => leave(Object.fromEntries(Object.entries(answers).filter(([key]) => !KEYS[step].includes(key as keyof WelcomeAnswers))))
  const next = (event: FormEvent) => {
    event.preventDefault()
    if (answered) leave({ ...answers, ...Object.fromEntries(KEYS[step].filter((key) => shown[key] !== undefined).map((key) => [key, shown[key]])) })
  }
  const back = () => {
    if (motion || saving) return
    keep(answers, step - 1)
    show(step - 1)
  }

  const answered = [shown.channelId !== undefined, shown.skipMode === "dj" ? Boolean(shown.djRoles?.length) : Boolean(shown.skipMode), true, Boolean(shown.mood), shown.autoplay !== undefined][step]
  const toggleRole = (id: string) => {
    const roles = shown.djRoles ?? []
    pick({ skipMode: "dj", djRoles: roles.includes(id) ? roles.filter((role) => role !== id) : [...roles, id] })
  }

  const questions = questionList({ text, shown, pick, setup, toggleRole, volume, preview, includes })
  const question = questions[step]
  const last = step === QUESTIONS - 1

  return (
    <div className="my-auto pt-24 sm:pt-6 lg:pr-56">
      <div className="relative mx-auto max-w-3xl">
        {/* The record looks out of its sleeve and turns a little further with every question. */}
        <div aria-hidden className="absolute -top-20 right-3 size-52 sm:hidden lg:-right-48 lg:top-1/2 lg:block lg:size-[26rem] lg:-translate-y-1/2">
          <div className="h-full w-full transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `rotate(${step * 24}deg)` }}>
            <Image src="/3d/record-08.webp" alt="" width={640} height={640} priority className={cn("h-full w-full object-contain", preview.playing && "record-spin")} />
          </div>
        </div>
        <QuestionSleeve {...{ next, saving, motion, step, heading, question, problem, answered, last, skip, back }} />
      </div>
    </div>
  )
}
