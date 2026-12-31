import Image from "next/image"
import type { Words } from "@/lib/i18n/translate"
import { cn } from "@/lib/utils"
import { SCENES, type SceneId } from "./scenes"

/** One of the 3D pictures, 16:9. Without `text` it is decoration and stays silent for screen readers. */
export function Scene({ id, text, className, sizes = "100vw", priority }: { id: SceneId; text?: (_words: Words) => string; className?: string; sizes?: string; priority?: boolean }) {
  return <Image src={`/scenes/${id}.webp`} alt={text ? text(SCENES[id].alt) : ""} width={1600} height={900} sizes={sizes} priority={priority} className={cn("object-cover", className)} style={{ backgroundColor: SCENES[id].ground }} />
}
