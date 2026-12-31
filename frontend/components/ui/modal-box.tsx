"use client"

import type { ComponentProps } from "react"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"

/** The box of a self-made dialog. Mount it only while the dialog is open. */
export function ModalBox({ onClose, ...props }: { onClose: () => void } & ComponentProps<"div">) {
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  return <div ref={box} role="dialog" aria-modal="true" tabIndex={-1} style={{ outline: "none" }} {...props} />
}
