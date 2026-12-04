import { config } from "dotenv";
import postgres from "postgres";
import { randomUUID } from "node:crypto";

config({ path: ".env.local" });

const MONITORS = Number(process.argv[2] ?? 12);
const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });

type Result = { test: string; ms: number; plan: string };

function nodes(p: any, out: string[] = []): string[] {
    out.push(p["Node Type"] + (p["Index Name"] ? ` (${p["Index Name"]})` : ""));
    for (const c of p.Plans ?? []) nodes(c, out);
    return out;
}

// median of 5 runs, execution time reported by EXPLAIN ANALYZE
async function measure(test: string, query: string): Promise<Result> {
    const times: number[] = [];
    let plan: any;
    for (let i = 0; i < 5; i++) {
        const rows = await sql.unsafe(`EXPLAIN (ANALYZE, FORMAT JSON) ${query}`);
        const raw = rows[0]["QUERY PLAN"];
        const doc = (typeof raw === "string" ? JSON.parse(raw) : raw)[0];
        times.push(doc["Execution Time"]);
        plan = doc.Plan;
    }
    times.sort((a, b) => a - b);
    return { test, ms: Math.round(times[2] * 100) / 100, plan: [...new Set(nodes(plan))].join(" > ") };
}

async function main() {
    try {
        console.log(`Creating scratch tables for ${MONITORS} monitors...`);
        await sql.unsafe("DROP TABLE IF EXISTS bench_checks, bench_daily, bench_monitors");
        await sql.unsafe("CREATE TABLE bench_monitors (id uuid PRIMARY KEY)");
        await sql.unsafe(`
      CREATE TABLE bench_checks (
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        monitor_id uuid NOT NULL,
        checked_at timestamptz NOT NULL,
        status_code integer,
        response_ms integer,
        is_up boolean NOT NULL
      )`);
        await sql.unsafe(`
      CREATE TABLE bench_daily (
        monitor_id uuid NOT NULL,
        day date NOT NULL,
        total integer NOT NULL,
        up integer NOT NULL,
        avg_ms integer,
        PRIMARY KEY (monitor_id, day)
      )`);

        const ids = Array.from({ length: MONITORS }, () => randomUUID());

        console.log("Seeding 90 days of one-minute checks per monitor (this takes a while)...");
        for (const id of ids) {
            await sql`INSERT INTO bench_monitors (id) VALUES (${id}::uuid)`;
            await sql`
        INSERT INTO bench_checks (monitor_id, checked_at, status_code, response_ms, is_up)
        SELECT ${id}::uuid, s.ts, CASE WHEN s.up THEN 200 ELSE 500 END, 80 + (random() * 300)::int, s.up
        FROM (
          SELECT ts, random() > 0.002 AS up
          FROM generate_series(now() - interval '90 days', now(), interval '1 minute') AS ts
        ) s
      `;
            process.stdout.write(".");
        }
        console.log();

        await sql.unsafe(`
      INSERT INTO bench_daily
      SELECT monitor_id, (checked_at AT TIME ZONE 'UTC')::date, count(*)::int,
             (count(*) FILTER (WHERE is_up))::int, avg(response_ms)::int
      FROM bench_checks
      GROUP BY 1, 2
    `);
        await sql.unsafe("ANALYZE bench_checks");
        await sql.unsafe("ANALYZE bench_daily");

        const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM bench_checks`;

        // one user with 3 monitors opens their status page
        const list = ids.slice(0, 3).map((i) => `'${i}'`).join(",");

        const uptimeRaw = `
      SELECT monitor_id, (checked_at AT TIME ZONE 'UTC')::date AS day,
             count(*) AS total, count(*) FILTER (WHERE is_up) AS up
      FROM bench_checks
      WHERE monitor_id IN (${list}) AND checked_at > now() - interval '90 days'
      GROUP BY 1, 2`;

        const uptimeRollup = `
      SELECT monitor_id, day, total, up
      FROM bench_daily
      WHERE monitor_id IN (${list}) AND day > (now() AT TIME ZONE 'UTC')::date - 90`;

        // what the pinger runs every minute to find due monitors
        const latest = `
      SELECT m.id, l.checked_at
      FROM bench_monitors m
      LEFT JOIN LATERAL (
        SELECT checked_at FROM bench_checks c
        WHERE c.monitor_id = m.id
        ORDER BY checked_at DESC LIMIT 1
      ) l ON true`;

        const results: Result[] = [];

        console.log("Measuring without the index...");
        results.push(await measure("90-day uptime from raw checks, no index", uptimeRaw));
        results.push(await measure("Latest check per monitor, no index", latest));

        console.log("Adding the composite index...");
        await sql.unsafe("CREATE INDEX idx_bench_monitor_time ON bench_checks (monitor_id, checked_at DESC)");
        await sql.unsafe("ANALYZE bench_checks");

        console.log("Measuring with the index...");
        results.push(await measure("90-day uptime from raw checks, with index", uptimeRaw));
        results.push(await measure("Latest check per monitor, with index", latest));

        console.log("Measuring the rollup...");
        results.push(await measure("90-day uptime from daily_stats rollup", uptimeRollup));

        const [{ size }] = await sql<{ size: string }[]>`
      SELECT pg_size_pretty(pg_total_relation_size('bench_checks')) AS size
    `;

        console.log(`\nRows in checks: ${n.toLocaleString()} (${size} with index)\n`);
        console.table(results);

        const byName = (t: string) => results.find((r) => r.test === t)!.ms;
        const slow = byName("90-day uptime from raw checks, no index");
        const fast = byName("90-day uptime from daily_stats rollup");
        const lSlow = byName("Latest check per monitor, no index");
        const lFast = byName("Latest check per monitor, with index");

        console.log(`Status page query: ${slow} ms -> ${fast} ms (${Math.round(slow / fast)}x faster)`);
        console.log(`Latest-check lookup: ${lSlow} ms -> ${lFast} ms (${Math.round(lSlow / lFast)}x faster)`);
    } finally {
        await sql.unsafe("DROP TABLE IF EXISTS bench_checks, bench_daily, bench_monitors");
        await sql.end();
        console.log("\nScratch tables dropped.");
    }
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});