import { sql } from "@/lib/db";

const RETENTION_DAYS = 100;
const MONTHS_AHEAD = 2;

const monthStart = (y: number, m: number) => new Date(Date.UTC(y, m, 1));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const tableName = (d: Date) =>
    `checks_${d.getUTCFullYear()}_${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

export async function maintainPartitions() {
    const now = new Date();
    const created: string[] = [];
    const dropped: string[] = [];

    // create current month plus the next two if they don't exist
    for (let i = 0; i <= MONTHS_AHEAD; i++) {
        const start = monthStart(now.getUTCFullYear(), now.getUTCMonth() + i);
        const end = monthStart(now.getUTCFullYear(), now.getUTCMonth() + i + 1);
        const table = tableName(start);

        const [{ exists }] = await sql<{ exists: boolean }[]>`
      SELECT to_regclass(${"public." + table}) IS NOT NULL AS exists
    `;
        if (!exists) {
            await sql.unsafe(
                `CREATE TABLE ${table} PARTITION OF checks FOR VALUES FROM ('${iso(start)}') TO ('${iso(end)}')`
            );
            created.push(table);
        }
    }

    // drop partitions that ended more than RETENTION_DAYS ago
    const parts = await sql<{ relname: string }[]>`
    SELECT c.relname
    FROM pg_inherits i
    JOIN pg_class c ON c.oid = i.inhrelid
    JOIN pg_class p ON p.oid = i.inhparent
    WHERE p.relname = 'checks'
  `;
    const cutoff = Date.now() - RETENTION_DAYS * 86_400_000;

    for (const { relname } of parts) {
        const m = /^checks_(\d{4})_(\d{2})$/.exec(relname);
        if (!m) continue;
        const end = monthStart(Number(m[1]), Number(m[2])); // first day of the next month
        if (end.getTime() < cutoff) {
            await sql.unsafe(`DROP TABLE ${relname}`);
            dropped.push(relname);
        }
    }

    return { created, dropped };
}