/** What several files here share. */
import type { AccessState } from "@/lib/support/access"
import type { TicketDetail } from "@/lib/team/tickets"

export type Loaded = TicketDetail & { access: { state: AccessState; until: string | null } | null; people: Array<{ id: string; name: string }>; me: { id: string; name: string } }
