"use client"

/** The picture of a person. */

export const Avatar = ({ name, url, large }: { name: string; url: string | null; large?: boolean }) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-bold text-white ${large ? "size-16 text-2xl" : "size-10"}`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Discord avatar */}
    {url ? <img src={url} alt="" className="size-full object-cover" /> : (name[0] ?? "?").toUpperCase()}
  </span>
)
