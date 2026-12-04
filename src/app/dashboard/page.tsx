import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { MAX_MONITORS } from "@/lib/constants";
import MonitorsView, { type MonitorRow } from "./monitors-view";

type Row = {
    id: string;
    name: string;
    url: string;
    interval_seconds: number;
    is_active: boolean;
    is_down: boolean;
    up_pct: string | null;
};

export default function DashboardPage() {
    return (
        <Suspense fallback={<div className="wrap"><p className="empty">Loading...</p></div>}>
            <Dashboard />
        </Suspense>
    );
}

async function Dashboard() {
    await connection();

    const session = await auth();
    if (!session) redirect("/login");

    const rows = await sql<Row[]>`
    SELECT m.id, m.name, m.url, m.interval_seconds, m.is_active,
           EXISTS (
             SELECT 1 FROM incidents i WHERE i.monitor_id = m.id AND i.resolved_at IS NULL
           ) AS is_down,
           u.up_pct
    FROM monitors m
    LEFT JOIN LATERAL (
      SELECT round(100.0 * count(*) FILTER (WHERE c.is_up) / NULLIF(count(*), 0), 2) AS up_pct
      FROM checks c
      WHERE c.monitor_id = m.id AND c.checked_at > now() - interval '90 days'
    ) u ON true
    WHERE m.user_id = ${session.user.id}
    ORDER BY m.created_at DESC
  `;

    const monitors: MonitorRow[] = rows.map((r) => ({
        id: r.id,
        name: r.name,
        url: r.url,
        interval_seconds: r.interval_seconds,
        uptime: r.up_pct,
        status: !r.is_active ? "paused" : r.is_down ? "down" : r.up_pct === null ? "pending" : "up",
    }));

    return <MonitorsView monitors={monitors} max={MAX_MONITORS} />;
}