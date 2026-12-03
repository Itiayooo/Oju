import "dotenv/config";
import { config } from "dotenv";
import postgres from "postgres";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

config({ path: ".env.local" });

const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });
const dir = path.join(process.cwd(), "migrations");

async function main() {
    await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `;

    const applied = new Set(
        (await sql`SELECT name FROM schema_migrations`).map((r) => r.name as string)
    );

    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
        if (applied.has(file)) continue;
        const content = await readFile(path.join(dir, file), "utf8");

        await sql.begin(async (tx) => {
            await tx.unsafe(content);
            await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
        });

        console.log(`applied ${file}`);
    }

    console.log("migrations up to date");
    await sql.end();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});