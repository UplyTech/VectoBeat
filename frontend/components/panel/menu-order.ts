export type MenuPrefs = { pinned: string[]; hidden: string[]; order: string[] }

export const EMPTY_MENU: MenuPrefs = { pinned: [], hidden: [], order: [] }
export const menuKey = (userId: string) => `panel_menu_${userId}`

const names = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((entry): entry is string => typeof entry === "string"))] : [])

export const parseMenu = (saved: string | null): MenuPrefs => {
  try {
    const raw = JSON.parse(saved ?? "{}") ?? {}
    return { pinned: names(raw.pinned), hidden: names(raw.hidden), order: names(raw.order) }
  } catch {
    return EMPTY_MENU
  }
}

export const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id])

export const moveInMenu = (list: string[], id: string, to: number) => {
  const rest = list.filter((entry) => entry !== id)
  rest.splice(to, 0, id)
  return rest
}

/** Order within a group. Pages this person has never sorted come last. */
export const sortItems = <I extends { id: string }>(items: I[], order: string[]) => {
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  return [...items].sort((a, b) => rank(a.id) - rank(b.id))
}

/** The menu the way this person has arranged it. */
export const arrangeMenu = <I extends { id: string }>(groups: Array<{ label: string; items: I[] }>, prefs: MenuPrefs, active: string) => {
  const all = groups.flatMap((group) => group.items)
  const pinned = prefs.pinned.flatMap((id) => all.find((item) => item.id === id) ?? [])
  const shown = (item: I) => !pinned.includes(item) && (!prefs.hidden.includes(item.id) || item.id === active)
  return {
    pinned,
    groups: groups.map((group) => ({ ...group, items: sortItems(group.items, prefs.order).filter(shown) })).filter((group) => group.items.length > 0),
  }
}
