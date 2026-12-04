import { Suspense } from "react";
import { notFound } from "next/navigation";
import { cacheLife } from "next/cache";
import { sql } from "@/lib/db";

type MonitorView = { id: string; name: string; down: boolean; uptime: string | null; days: (number | null)[] };
type IncidentView = { id: string; name: string; started: string; resolved: string | null };
type StatusData = {
  name: string;
  monitors: MonitorView[];
  hours: (number | null)[];
  incidents: IncidentView[];
} | null;

// cached for a minute, so a busy status page costs one DB read per minute
async function getStatus(slug: string): Promise<StatusData> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });

  const [user] = await sql<{ id: string; name: string | null; slug: string }[]>`
    SELECT id, name, slug FROM users WHERE slug = ${slug}
  `;
  if (!user) return null;

  const monitors = await sql<{ id: string; name: string; is_down: boolean }[]>`
    SELECT m.id, m.name,
           EXISTS (SELECT 1 FROM incidents i WHERE i.monitor_id = m.id AND i.resolved_at IS NULL) AS is_down
    FROM monitors m
    WHERE m.user_id = ${user.id} AND m.is_active
    ORDER BY m.created_at
  `;

  const incidents = await sql<{ id: string; name: string; started_at: Date; resolved_at: Date | null }[]>`
    SELECT i.id::text AS id, m.name, i.started_at, i.resolved_at
    FROM incidents i JOIN monitors m ON m.id = i.monitor_id
    WHERE m.user_id = ${user.id}
    ORDER BY i.started_at DESC
    LIMIT 15
  `;

  const incidentViews = incidents.map((i) => ({
    id: i.id,
    name: i.name,
    started: i.started_at.toISOString(),
    resolved: i.resolved_at ? i.resolved_at.toISOString() : null,
  }));

  const title = user.name || user.slug;
  if (monitors.length === 0) return { name: title, monitors: [], hours: [], incidents: incidentViews };

  const ids = monitors.map((m) => m.id);

  const daily = await sql<{ monitor_id: string; ago: number; total: number; up: number }[]>`
    SELECT monitor_id, ((now() AT TIME ZONE 'UTC')::date - day) AS ago, total, up
    FROM daily_stats
    WHERE monitor_id IN ${sql(ids)} AND day > (now() AT TIME ZONE 'UTC')::date - 90
  `;

  const hourRows = await sql<{ ago: number; avg_ms: number }[]>`
    SELECT floor(extract(epoch FROM (now() - checked_at)) / 3600)::int AS ago,
           avg(response_ms)::int AS avg_ms
    FROM checks
    WHERE monitor_id IN ${sql(ids)} AND is_up AND response_ms IS NOT NULL
      AND checked_at > now() - interval '24 hours'
    GROUP BY 1
  `;

  const hours: (number | null)[] = Array(24).fill(null);
  for (const r of hourRows) if (r.ago >= 0 && r.ago < 24) hours[23 - r.ago] = r.avg_ms;

  const views: MonitorView[] = monitors.map((m) => {
    const days: (number | null)[] = Array(90).fill(null);
    let up = 0;
    let total = 0;
    for (const d of daily) {
      if (d.monitor_id !== m.id || d.ago < 0 || d.ago > 89) continue;
      days[89 - d.ago] = (100 * d.up) / d.total;
      up += d.up;
      total += d.total;
    }
    return {
      id: m.id,
      name: m.name,
      down: m.is_down,
      uptime: total > 0 ? ((100 * up) / total).toFixed(2) : null,
      days,
    };
  });

  return { name: title, monitors: views, hours, incidents: incidentViews };
}

function barColor(v: number | null) {
  if (v === null) return "var(--nodata)";
  return v >= 99.5 ? "var(--green)" : v >= 95 ? "var(--red-soft)" : "var(--red)";
}

function fmtDate(iso: string) {
  return (
    new Date(iso).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC"
  );
}

function fmtDuration(start: string, end: string) {
  const mins = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function ResponseChart({ hours }: { hours: (number | null)[] }) {
  const pts = hours.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);

  if (pts.length < 2) {
    return <p className="empty">Not enough data yet.</p>;
  }

  const max = Math.max(...pts.map((p) => p.v));
  const avg = Math.round(pts.reduce((s, p) => s + p.v, 0) / pts.length);
  const top = max * 1.15;
  const line = pts
    .map((p) => `${(p.i / 23) * 600},${110 - (p.v / top) * 100}`)
    .join(" ");

  return (
    <>
      <div className="ph"><b>Response time</b><span>Avg {avg} ms · Peak {max} ms</span></div>
      <div className="chart">
        <svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Response time, last 24 hours">
          <polyline
            points={line}
            fill="none"
            stroke="var(--text)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="axis"><span>24 hours ago</span><span>Now</span></div>
      </div>
    </>
  );
}

export default function StatusPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<div className="wrap"><p className="empty">Loading...</p></div>}>
      <Status params={params} />
    </Suspense>
  );
}

async function Status({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getStatus(slug.toLowerCase());
  if (!data) notFound();

  const downCount = data.monitors.filter((m) => m.down).length;

  return (
    <div className="wrap">
      <div className="sp-head">
        <h2>{data.name}</h2>
      </div>

      {data.monitors.length > 0 && (
        <div className={`banner${downCount ? " down" : ""}`}>
          <i />
          {downCount === 0
            ? "All systems operational"
            : downCount === data.monitors.length
              ? "All systems are down"
              : "Some systems are down"}
        </div>
      )}

      <div className="panel">
        <div className="ph"><b>Uptime</b><span>Past 90 days</span></div>
        {data.monitors.length === 0 && <p className="empty">No public monitors yet.</p>}
        {data.monitors.map((m) => (
          <div className="svc" key={m.id}>
            <div className="top">
              <b>
                {m.name}
                <em className={m.down ? "dn" : ""}>{m.down ? "Down" : "Operational"}</em>
              </b>
              <span>{m.uptime ? `${m.uptime}% uptime` : "No data yet"}</span>
            </div>
            <div className="bars">
              {m.days.map((v, i) => (
                <div key={i} style={{ background: barColor(v) }} title={v === null ? "No data" : `${v.toFixed(2)}%`} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {data.monitors.length > 0 && (
        <div className="panel">
          <ResponseChart hours={data.hours} />
        </div>
      )}

      <div className="panel">
        <div className="ph"><b>Incident history</b><span>Most recent first</span></div>
        {data.incidents.length === 0 && <p className="empty">No incidents reported.</p>}
        {data.incidents.map((i) => (
          <div className="inc" key={i.id}>
            <b>{i.name}</b>
            <span>{fmtDate(i.started)}</span>
            <span>{i.resolved ? `Resolved after ${fmtDuration(i.started, i.resolved)}` : "Ongoing"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}