"use client"

/** The picture of a person. */
import Image from "next/image"

export const Avatar = ({ url, name }: { url?: string | null; name?: string | null }) => (
  <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-bold text-white">
    {url ? <Image src={url} alt="" width={32} height={32} className="size-full object-cover" unoptimized /> : (name ?? "?").slice(0, 1).toUpperCase()}
  </span>
)
