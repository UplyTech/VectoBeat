import { PEOPLE } from "@/lib/tints"
import Image from "next/image"
import { commandLine } from "@/lib/command-names"
import type { Line } from "@/lib/functions/types"
import type { UiLanguage } from "@/lib/i18n/languages"
import type { Words } from "@/lib/i18n/translate"

const FACES: Record<string, string> = PEOPLE

/** A short scene from a text channel: people write, the bot answers. */
export function Talk({ lines, text, className }: { lines: Line[]; text: ((_words: Words) => string) & { language: UiLanguage }; className?: string }) {
  return (
    <ol className={className}>
      {lines.map((line, i) =>
        "bot" in line ? (
          <li key={i} className="flex gap-3.5 px-5 py-3">
            <Image src="/logo.png" alt="" width={44} height={44} className="size-11 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1.5 py-px align-middle text-sm">APP</span></p>
              <div className="mt-1.5 max-w-md rounded-md border-l-4 border-[#ff8a1e] bg-[#1a1b1e] px-4 py-3">
                <p className="font-semibold text-white">{text(line.bot)}</p>
                {line.body && <p className="mt-0.5 text-white/80">{text(line.body)}</p>}
              </div>
            </div>
          </li>
        ) : (
          <li key={i} className="flex gap-3.5 px-5 py-3">
            <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-[#1a0b02]" style={{ backgroundColor: FACES[line.who] ?? "#ff8a1e" }}>{line.who[0]}</span>
            <div className="min-w-0">
              <p className="font-semibold" style={{ color: FACES[line.who] ?? "#ff8a1e" }}>{line.who}</p>
              {line.says && <p className="text-white/90">{text(line.says)}</p>}
              {line.command && <p className="mt-0.5 w-fit rounded bg-[#5865f2]/30 px-2 py-0.5 font-medium text-[#d5d9ff] [overflow-wrap:anywhere]">{commandLine(line.command, text.language)}</p>}
            </div>
          </li>
        ),
      )}
    </ol>
  )
}
