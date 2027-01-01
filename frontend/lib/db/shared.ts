/** What several files here share. */
import { getPrismaClient } from "../prisma"

export const getPool = () => getPrismaClient()
