import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

async function main() {
    const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });
    console.table(await sql.unsafe(process.argv[2]));
    await sql.end();
}

main();