"use client"

/** The receipt after sending. */
import type { RefObject } from "react"
import { CANCELLATION_COPY, type CancellationLanguage } from "@/lib/contract-cancellation-copy"
import type { Receipt } from "./shared"

type CancellationText = (typeof CANCELLATION_COPY)[CancellationLanguage]

export const ReceiptBox = ({ receiptBox, t, receipt }: { receiptBox: RefObject<HTMLElement | null>; t: CancellationText; receipt: Receipt }) => (
  <section ref={receiptBox} tabIndex={-1} aria-labelledby="cancellation-received" className="wrap pt-28 outline-none md:pt-36" data-cancellation-receipt>
    <div className="max-w-3xl space-y-6">
      <h1 id="cancellation-received" className="text-4xl font-extrabold sm:text-5xl">
        {t.receivedTitle}
      </h1>
      <p role="status" className="text-lg text-foreground/75">{t.save}</p>
      <dl className="panel divide-y divide-border bg-card">
        <div className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr]">
          <dt className="text-foreground/65">{t.reference}</dt>
          <dd className="font-mono">{receipt.reference}</dd>
        </div>
        {receipt.summary.map(([label, value]) => (
          <div key={label} className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr]">
            <dt className="text-foreground/65">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={() => window.print()} className="btn btn-line">
        {t.print}
      </button>
    </div>
  </section>
)
