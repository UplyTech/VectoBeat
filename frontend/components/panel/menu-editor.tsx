"use client"

import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Pin, PinOff, X } from "lucide-react"
import { EMPTY_MENU, moveInMenu, sortItems, toggleIn, type MenuPrefs } from "./menu-order"
import type { PanelGroup, PanelItem } from "./shell"
import { useUndo } from "./undo"
import { useSort } from "./use-sort"
import { T } from "@/components/site/t"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { useText, useTr } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const ICON = "flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground disabled:opacity-25 sm:size-9"

/** Everyone arranges the menu for themselves. Each change counts at once. */
export function MenuEditor({ groups, prefs, onChange, onClose }: { groups: PanelGroup[]; prefs: MenuPrefs; onChange: (_prefs: MenuPrefs) => void; onClose: () => void }) {
  const text = useText()
  const { say } = useUndo()
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  const change = (next: MenuPrefs) => {
    onChange(next)
    say(text({ en: "Menu saved", de: "Menü gespeichert" }), () => onChange(prefs))
  }
  const all = groups.flatMap((group) => group.items)
  const pinned = prefs.pinned.flatMap((id) => all.find((item) => item.id === id) ?? [])
  const untouched = !prefs.pinned.length && !prefs.hidden.length && !prefs.order.length

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="menu-editor-title" tabIndex={-1} className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-2xl border border-border bg-[#141018] outline-none sm:rounded-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 id="menu-editor-title" className="font-sans text-xl font-semibold tracking-normal">{text({ en: "Arrange the menu", de: "Menü anpassen" })}</h2>
            <p className="mt-1 text-foreground/65">{text({ en: "Only you see it like this, and only in this browser.", de: "Nur du siehst es so, und nur in diesem Browser." })}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={text({ en: "Close", de: "Schließen" })} className={ICON}><X size={20} /></button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4 sm:px-4">
          {pinned.length > 0 && <Section title={text({ en: "Pinned", de: "Angepinnt" })} items={pinned} prefs={prefs} change={change} pinned />}
          {groups.map((group) => {
            const items = sortItems(group.items, prefs.order).filter((item) => !prefs.pinned.includes(item.id))
            return items.length > 0 && <Section key={group.label} title={<T>{group.label}</T>} items={items} prefs={prefs} change={change} />
          })}
        </div>
        <footer className="flex flex-wrap justify-between gap-3 border-t border-border px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" disabled={untouched} onClick={() => change(EMPTY_MENU)} className="btn btn-line disabled:opacity-40">{text({ en: "Back to the start", de: "Zurücksetzen" })}</button>
          <button type="button" onClick={onClose} className="btn btn-line">{text({ en: "Done", de: "Fertig" })}</button>
        </footer>
      </div>
    </div>
  )
}

function Section({ title, items, prefs, change, pinned }: { title: React.ReactNode; items: PanelItem[]; prefs: MenuPrefs; change: (_prefs: MenuPrefs) => void; pinned?: boolean }) {
  const text = useText()
  const tr = useTr()
  const ids = items.map((item) => item.id)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length) return
    const next = moveInMenu(ids, ids[from], to)
    if (pinned) change({ ...prefs, pinned: next })
    else change({ ...prefs, order: [...prefs.order.filter((id) => !next.includes(id)), ...next] })
  }
  const { list, start, mark } = useSort<HTMLUListElement>(move)
  return (
    <section>
      <h3 className="px-2 pb-1 text-sm font-normal text-foreground/60">{title}</h3>
      <ul ref={list}>
        {items.map(({ id, label, Icon }, i) => {
          const name = tr(label)
          const hidden = prefs.hidden.includes(id)
          return (
            <li key={id} data-row={i} onPointerDown={start} className={cn("flex items-center gap-1 rounded-lg pl-1 hover:bg-foreground/4", mark(i))}>
              <span data-handle className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-foreground/45"><GripVertical aria-hidden size={18} /></span>
              <Icon aria-hidden size={19} className={cn("mx-1 shrink-0", hidden && "opacity-40")} />
              <span className={cn("min-w-0 flex-1 truncate font-medium", hidden && "text-foreground/50 line-through")}>{name}</span>
              <button type="button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={text({ en: `Move ${name} up`, de: `${name} nach oben` })} className={ICON}><ArrowUp size={17} /></button>
              <button type="button" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={text({ en: `Move ${name} down`, de: `${name} nach unten` })} className={ICON}><ArrowDown size={17} /></button>
              <button type="button" aria-pressed={Boolean(pinned)} onClick={() => change({ ...prefs, pinned: toggleIn(prefs.pinned, id), hidden: prefs.hidden.filter((entry) => entry !== id) })} aria-label={text({ en: `Pin ${name}`, de: `${name} anpinnen` })} className={cn(ICON, pinned && "text-primary")}>{pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
              {!pinned && <button type="button" aria-pressed={hidden} onClick={() => change({ ...prefs, hidden: toggleIn(prefs.hidden, id) })} aria-label={text({ en: `Hide ${name}`, de: `${name} ausblenden` })} className={ICON}>{hidden ? <EyeOff size={17} /> : <Eye size={17} />}</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
