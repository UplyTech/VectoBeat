/** All plans side by side. */
import type { PageText } from "@/lib/ui-language-server"
import { Words } from "@/components/site/words"
import { Band } from "@/components/site/blocks"
import { T } from "@/components/site/t"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import { cn } from "@/lib/utils"
import { TIERS, COMPARISON_ROWS } from "./rows"
import { Value } from "./value"

export const PlanComparison = ({ text }: { text: PageText }) => (
  <Band tone="violet" id="compare" className="mt-24">
    <h2 className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Side by side", de: "Im Vergleich" })}</Words></h2>
    <table className="mt-10 hidden w-full table-fixed text-left text-lg md:table">
      <thead>
        <tr className="border-b border-border">
          <th scope="col" className="w-[30%] py-4 pr-4 font-medium text-foreground/60">{text({ en: "What you get", de: "Was du bekommst" })}</th>
          {TIERS.map((id) => (
            <th key={id} scope="col" className={cn("px-4 py-4 font-display text-xl font-extrabold", id === "pro" && "text-primary")}>
              {MEMBERSHIP_TIERS[id].name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {COMPARISON_ROWS.map((row) => (
          <tr key={row.feature} className="border-b border-border/70">
            <th scope="row" className="py-4 pr-4 font-semibold">
              <T>{row.feature}</T>
            </th>
            {TIERS.map((id) => (
              <td key={id} className={cn("px-4 py-4 text-foreground/75", id === "pro" && "bg-black/25 font-medium text-foreground")}>
                <Value value={row.tiers[id]} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <div className="mt-6 space-y-3 md:hidden">
      {TIERS.map((id) => (
        <details key={id} open={id === "pro"} className="group bg-black/25 px-5">
          <summary className="font-display flex min-h-14 cursor-pointer list-none items-center justify-between text-xl font-extrabold [&::-webkit-details-marker]:hidden">
            {MEMBERSHIP_TIERS[id].name}
            <span className="text-primary transition-transform group-open:rotate-180">▾</span>
          </summary>
          <dl className="border-t border-border pb-3">
            {COMPARISON_ROWS.map((row) => (
              <div key={row.feature} className="flex items-center justify-between gap-4 border-b border-border/50 py-3 last:border-0">
                <dt className="text-foreground/75">
                  <T>{row.feature}</T>
                </dt>
                <dd className="shrink-0 text-right font-medium">
                  <Value value={row.tiers[id]} />
                </dd>
              </div>
            ))}
          </dl>
        </details>
      ))}
    </div>
  </Band>
)
