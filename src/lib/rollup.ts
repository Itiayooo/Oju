import { sql } from "@/lib/db";

// recomputes yesterday and today (UTC) from raw checks; idempotent upsert
export async function refreshDailyStats() {
    await sql`
    INSERT INTO daily_stats (monitor_id, day, total, up, avg_ms)
    SELECT monitor_id,
           (checked_at AT TIME ZONE 'UTC')::date AS day,
           count(*)::int,
           (count(*) FILTER (WHERE is_up))::int,
           (avg(response_ms) FILTER (WHERE is_up))::int
    FROM checks
    WHERE checked_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') - interval '1 day') AT TIME ZONE 'UTC'
    GROUP BY monitor_id, day
    ON CONFLICT (monitor_id, day) DO UPDATE
      SET total = EXCLUDED.total, up = EXCLUDED.up, avg_ms = EXCLUDED.avg_ms
  `;
}