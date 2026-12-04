import { sql } from "@/lib/db";

type Pending = {
    id: number;
    kind: "down" | "up";
    email: string;
    name: string;
    url: string;
    started_at: Date;
    resolved_at: Date | null;
};

function compose(a: Pending) {
    if (a.kind === "down") {
        return {
            subject: `${a.name} is down`,
            text: `Oju detected that ${a.name} (${a.url}) failed 3 checks in a row.\nStarted: ${a.started_at.toISOString()}`,
        };
    }
    const end = a.resolved_at ?? new Date();
    const mins = Math.max(1, Math.round((end.getTime() - a.started_at.getTime()) / 60_000));
    return {
        subject: `${a.name} is back up`,
        text: `${a.name} (${a.url}) is responding again.\nDowntime: about ${mins} min`,
    };
}

async function sendEmail(to: string, subject: string, text: string) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY!,
            "content-type": "application/json",
            accept: "application/json",
        },
        body: JSON.stringify({
            sender: {
                name: process.env.ALERT_FROM_NAME ?? "Oju",
                email: process.env.ALERT_FROM_EMAIL,
            },
            to: [{ email: to }],
            subject,
            textContent: text,
        }),
        signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`Brevo ${res.status}: ${body.slice(0, 200)}`);
    }
}

export async function sendPendingAlerts() {
    if (!process.env.BREVO_API_KEY || !process.env.ALERT_FROM_EMAIL) {
        return { sent: 0, failed: 0 };
    }

    let sent = 0;
    let failed = 0;

    await sql.begin(async (tx) => {
        // SKIP LOCKED: if two cron runs overlap, they never grab the same alert
        const pending = await tx<Pending[]>`
      SELECT a.id, a.kind, u.email, m.name, m.url, i.started_at, i.resolved_at
      FROM alerts a
      JOIN monitors m ON m.id = a.monitor_id
      JOIN users u ON u.id = m.user_id
      JOIN incidents i ON i.id = a.incident_id
      WHERE a.sent_at IS NULL AND a.attempts < 5
      ORDER BY a.created_at
      LIMIT 20
      FOR UPDATE OF a SKIP LOCKED
    `;

        for (const a of pending) {
            const { subject, text } = compose(a);
            try {
                await sendEmail(a.email, subject, text);
                sent++;
                await tx`
          UPDATE alerts SET sent_at = now(), attempts = attempts + 1 WHERE id = ${a.id}
        `;
            } catch (e) {
                failed++;
                await tx`
          UPDATE alerts
          SET attempts = attempts + 1, last_error = ${(e as Error).message}
          WHERE id = ${a.id}
        `;
            }
        }
    });

    return { sent, failed };
}