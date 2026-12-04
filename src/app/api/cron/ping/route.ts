import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { checkUrl, type CheckResult } from "@/lib/pinger";
import { processIncidents } from "@/lib/incidents";
import { sendPendingAlerts } from "@/lib/alerts";
import { refreshDailyStats } from "@/lib/rollup";

// export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Due = { id: string; url: string; expected_status: number };
type Row = CheckResult & { monitor_id: string };

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return new NextResponse("CRON_SECRET not set", { status: 500 });
    if (req.headers.get("authorization") !== `Bearer ${secret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    // monitors whose last check is older than their interval (5s tolerance for cron jitter)
    const due = await sql<Due[]>`
    SELECT m.id, m.url, m.expected_status
    FROM monitors m
    LEFT JOIN LATERAL (
      SELECT checked_at FROM checks c
      WHERE c.monitor_id = m.id
      ORDER BY checked_at DESC
      LIMIT 1
    ) last ON true
    WHERE m.is_active
      AND (last.checked_at IS NULL
           OR last.checked_at <= now() - make_interval(secs => m.interval_seconds - 5))
  `;

    const rows: Row[] = [];
    for (let i = 0; i < due.length; i += 10) {
        const batch = due.slice(i, i + 10);
        const results = await Promise.all(
            batch.map(async (m) => ({
                monitor_id: m.id,
                ...(await checkUrl(m.url, m.expected_status)),
            }))
        );
        rows.push(...results);
    }

    if (rows.length > 0) {
        await sql`
      INSERT INTO checks ${sql(rows, "monitor_id", "status_code", "response_ms", "is_up", "error")}
    `;
    }

    const incidents = await processIncidents(rows.map((r) => r.monitor_id));
    const alerts = await sendPendingAlerts();

    await refreshDailyStats();

    return NextResponse.json({ checked: rows.length, ...incidents, alerts });
}
