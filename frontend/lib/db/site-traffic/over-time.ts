/** Visits per day and per month. */
import { getPool } from "../shared"

/** Visits per day and per month. */
export const rowsOverTime = async (db: NonNullable<ReturnType<typeof getPool>>, sinceDaily: Date) => {
  const dailyRows = await db.$queryRaw<
    Array<{
      bucket: Date
      views: bigint
      visitors: bigint
    }>
  >`
    SELECT
      DATE(created_at) AS bucket,
      COUNT(*) AS views,
      COUNT(DISTINCT ip_hash) AS visitors
    FROM site_page_views
    WHERE created_at >= ${sinceDaily}
    GROUP BY DATE(created_at)
    ORDER BY bucket ASC
  `

  const monthlyRows = await db.$queryRaw<
    Array<{
      bucket: string
      views: bigint
      visitors: bigint
    }>
  >`
    SELECT
      DATE_FORMAT(created_at, '%Y-%m-01') AS bucket,
      COUNT(*) AS views,
      COUNT(DISTINCT ip_hash) AS visitors
    FROM site_page_views
    GROUP BY DATE_FORMAT(created_at, '%Y-%m-01')
    ORDER BY bucket ASC
  `
  return { dailyRows, monthlyRows }
}
