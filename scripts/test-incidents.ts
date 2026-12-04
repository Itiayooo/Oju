import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

const sql = postgres(process.env.DATABASE_URL!, { ssl: "require", max: 1 });
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function ping() {
    const res = await fetch("http://localhost:3000/api/cron/ping", {
        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
    });
    console.log(res.status, await res.text());
}

async function show() {
    console.table(await sql`SELECT id, started_at, resolved_at FROM incidents`);
    console.table(await sql`SELECT kind, sent_at, attempts, last_error FROM alerts`);
}

async function main() {
    console.log("Step 1: make the bad monitor fail again");
    await sql`UPDATE monitors SET expected_status = 200 WHERE url LIKE '%doesnotexist%'`;

    for (let i = 1; i <= 4; i++) {
        console.log(`Ping ${i} of 4`);
        await ping();
        await sleep(31);
    }
    console.log("After failures, expect 1 incident and 1 down alert:");
    await show();

    console.log("Step 2: make the monitor pass, expect recovery");
    await sql`UPDATE monitors SET expected_status = 404 WHERE url LIKE '%doesnotexist%'`;
    await ping();
    console.log("After recovery, expect resolved_at filled and 2 alerts:");
    await show();

    await sql.end();
}

main();