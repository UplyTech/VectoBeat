import { Star } from "lucide-react"

export function Stars({ value, label }: { value: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5 text-primary">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={18} fill={star <= value ? "currentColor" : "none"} />
      ))}
    </span>
  )
}
