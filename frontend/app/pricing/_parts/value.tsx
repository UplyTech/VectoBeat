/** One cell of the comparison. */
import { Check, Minus } from "lucide-react"
import { T } from "@/components/site/t"

export const Value = ({ value }: { value: string | boolean }) => {
  if (value === true) return <Check aria-label="Yes" size={20} className="text-primary" />
  if (value === false) return <Minus aria-label="No" size={20} className="text-foreground/60" />
  return <T>{value}</T>
}
