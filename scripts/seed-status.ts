import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

async function main() {
    const slug = process.argv[2];
    if (!slug) throw new Error("usage: npx tsx scripts/seed-status.ts <slug>");
    const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });

    const days = await sql`
    INSERT INTO daily_stats (monitor_id, day, total, up, avg_ms)
    SELECT m.id, d::date, 1440,
           CASE WHEN random() > 0.93 THEN 1440 - (random() * 150)::int ELSE 1440 END,
           120 + (random() * 100)::int
    FROM monitors m
    CROSS JOIN generate_series(
      (now() AT TIME ZONE 'UTC')::date - 89,
      (now() AT TIME ZONE 'UTC')::date - 1,
      interval '1 day'
    ) AS d
    WHERE m.user_id = (SELECT id FROM users WHERE slug = ${slug})
    ON CONFLICT (monitor_id, day) DO NOTHING
  `;

    const checks = await sql`
    INSERT INTO checks (monitor_id, checked_at, status_code, response_ms, is_up)
    SELECT m.id, now() - make_interval(hours => h), 200, 120 + (random() * 200)::int, true
    FROM monitors m
    CROSS JOIN generate_series(1, 24) AS h
    WHERE m.user_id = (SELECT id FROM users WHERE slug = ${slug})
  `;

    console.log(`seeded ${days.count} daily rows and ${checks.count} checks`);
    await sql.end();
}

main();