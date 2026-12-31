import type { ReactNode } from "react"
import { Scene } from "@/components/blog/scene"
import { SCENES, type SceneId } from "@/components/blog/scenes"
import { cn } from "@/lib/utils"
import { Words } from "./words"
import { Prop3D, type PropName } from "./prop-3d"

const GROUNDS = {
  violet: "bg-[#2a1156] text-white [--soft:#e4d8ff]",
  orange: "bg-[#ff8a1e] text-[#1a0b02] [--soft:#3a1c05]",
} as const

/**
 * Head of a page, in several forms so that pages with different jobs look different.
 * With a `scene`: "split" lets the picture grow out of the coloured ground, "poster" shows it across the whole
 * page with the words on a slip of paper, "photo" tapes it onto paper. Without one: a coloured band or a quiet
 * head with an object, and `form="article"` for pages that are only read.
 */
export function PageHeader({
  title,
  intro,
  object,
  scene,
  actions,
  ground,
  form = "page",
  children,
}: {
  title: ReactNode
  intro?: ReactNode
  object?: PropName
  scene?: SceneId
  actions?: ReactNode
  ground?: keyof typeof GROUNDS
  form?: "page" | "article" | "split" | "poster" | "photo"
  children?: ReactNode
}) {
  if (scene) return <SceneHeader {...{ title, intro, scene, actions, form, children }} />
  const words = (
    <>
      <h1 className={cn("font-extrabold", form === "article" ? "max-w-[20ch] text-4xl sm:text-6xl" : "max-w-[16ch] text-[2.6rem] sm:text-6xl lg:text-7xl")}><Words now>{title}</Words></h1>
      {intro && <p className={cn("mt-5 max-w-[58ch] text-lg leading-relaxed sm:text-xl", ground ? "text-[var(--soft)]" : "text-foreground/75")}>{intro}</p>}
      {actions && <div className={cn("mt-8 flex flex-wrap gap-3", ground === "orange" && "on-orange")}>{actions}</div>}
      {children}
    </>
  )
  if (form === "article") return <header className="wrap pb-12 pt-28 md:pb-14 md:pt-36">{words}</header>
  if (ground) {
    return (
      <header className={cn("relative mb-16 pt-16 md:mb-24", GROUNDS[ground])}>
        <div className="wrap grid items-end gap-x-10 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="pb-12 pt-12 md:pb-20 md:pt-20">{words}</div>
          {object && <Prop3D name={object} className="-mb-10 -mt-6 w-56 justify-self-end drop-shadow-[0_30px_40px_rgba(0,0,0,.45)] sm:w-72 lg:-mb-16 lg:mt-0 lg:w-full" />}
        </div>
      </header>
    )
  }
  return (
    <header className="wrap grid items-center gap-x-10 gap-y-2 pb-14 pt-28 md:pb-20 md:pt-36 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="order-2 lg:order-1">{words}</div>
      {object && <Prop3D name={object} className="order-1 w-40 sm:w-52 lg:order-2 lg:w-full" />}
    </header>
  )
}

function SceneHeader({ title, intro, scene, actions, form, children }: { title: ReactNode; intro?: ReactNode; scene: SceneId; actions?: ReactNode; form: string; children?: ReactNode }) {
  const { ground, ink } = SCENES[scene]
  const light = ink !== "#ffffff"
  const buttons = actions && <div className={cn("mt-8 flex flex-wrap gap-3", light && "on-orange")}>{actions}</div>

  if (form === "poster") {
    return (
      <header className="mb-14 pt-16 md:mb-20" style={{ background: `linear-gradient(${ground} 70%, transparent 70%)` }}>
        <Scene id={scene} priority className="header-in max-h-[70svh] min-h-60 w-full object-[50%_38%] max-sm:aspect-[4/3] sm:aspect-video" />
        <div className="wrap">
          <div className="relative -mt-12 max-w-[56rem] bg-[#251049] p-6 text-white shadow-[0_24px_60px_rgba(0,0,0,.45)] sm:-mt-32 sm:p-11">
            <h1 className="max-w-[18ch] text-[2.4rem] font-extrabold sm:text-6xl"><Words now>{title}</Words></h1>
            {intro && <p className="mt-5 max-w-[58ch] text-lg leading-snug sm:text-2xl">{intro}</p>}
            {buttons}
            {children}
          </div>
        </div>
      </header>
    )
  }
  if (form === "photo") {
    return (
      <header className="mb-16 bg-[#251049] pt-24 md:mb-24 md:pt-28">
        <div className="wrap grid items-center gap-x-14 gap-y-10 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-20">
          <div className="order-2 lg:order-1">
            <h1 className="max-w-[15ch] text-[2.6rem] font-extrabold sm:text-6xl lg:text-7xl"><Words now>{title}</Words></h1>
            {intro && <p className="mt-5 max-w-[52ch] text-lg leading-relaxed sm:text-xl">{intro}</p>}
            {buttons}
            {children}
          </div>
          <div className="relative order-1 border-[10px] border-[#3b2270] bg-[#3b2270] shadow-[0_24px_54px_rgba(26,11,2,.3)] lg:order-2 lg:border-[14px]"><Scene id={scene} priority sizes="(min-width: 1024px) 660px, 100vw" className="header-in aspect-video w-full" /></div>
        </div>
      </header>
    )
  }
  return (
    <header className="relative mb-16 overflow-hidden pt-16 md:mb-24" style={{ background: ground, color: ink }}>
      <Scene id={scene} priority sizes="(min-width: 1024px) 60vw, 100vw" className="header-in aspect-[16/10] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:top-16 lg:aspect-auto lg:h-[calc(100%-4rem)] lg:w-[57%] lg:[mask-image:linear-gradient(90deg,transparent,#000_32%)]" />
      <div className="wrap relative">
        <div className={cn("max-w-[33rem] pb-14 xl:max-w-[34rem] pt-9 lg:flex lg:min-h-[33rem] lg:flex-col lg:justify-center lg:py-20", light ? "[--soft:#1a0b02]" : "[--soft:#fff]")}>
          <h1 className="text-[2.7rem] font-extrabold sm:text-6xl xl:text-[4rem]"><Words now>{title}</Words></h1>
          {intro && <p className="mt-5 max-w-[42ch] text-lg leading-relaxed text-[var(--soft)] sm:text-xl">{intro}</p>}
          {buttons}
          {children}
        </div>
      </div>
    </header>
  )
}
