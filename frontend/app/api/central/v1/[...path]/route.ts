import { handleCentral } from "@/lib/uplytech/central"

/** The way in for UplyTech. Addresses and rights stand in lib/uplytech/central.ts. */
const handler = (request: Request) => handleCentral(request)
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
