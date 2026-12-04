
"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { assertPublicUrl } from "@/lib/ssrf";
import { MAX_MONITORS } from "@/lib/constants";

const INTERVALS = [60, 120, 180, 300];

async function requireUserId() {
    const session = await auth();
    if (!session) throw new Error("Unauthorized");
    return session.user.id;
}

export async function addMonitor(_prev: string | null, formData: FormData) {
    const userId = await requireUserId();

    const name = String(formData.get("name") ?? "").trim();
    const rawUrl = String(formData.get("url") ?? "").trim();
    const interval = Number(formData.get("interval"));

    if (name.length < 1 || name.length > 60) return "Name must be 1-60 characters";
    if (!INTERVALS.includes(interval)) return "Invalid interval";

    let url: URL;
    try {
        url = new URL(rawUrl);
    } catch {
        return "Enter a valid URL, including https://";
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
        return "Only http and https URLs are allowed";
    }

    try {
        await assertPublicUrl(url.toString());
    } catch (e) {
        return (e as Error).message;
    }

    const [{ count }] = await sql`
        SELECT count(*)::int AS count FROM monitors WHERE user_id = ${userId}
    `;

    if (count >= MAX_MONITORS) return `Limit reached (${MAX_MONITORS} monitors)`;

    await sql`
        INSERT INTO monitors (user_id, name, url, interval_seconds)
        VALUES (${userId}, ${name}, ${url.toString()}, ${interval})
    `;

    revalidatePath("/dashboard");
    return null;
}

export async function toggleMonitor(id: string) {
    const userId = await requireUserId();

    await sql`
        UPDATE monitors SET is_active = NOT is_active
        WHERE id = ${id} AND user_id = ${userId}
    `;

    revalidatePath("/dashboard");
}

export async function deleteMonitor(id: string) {
    const userId = await requireUserId();

    await sql`
        DELETE FROM monitors WHERE id = ${id} AND user_id = ${userId}
    `;

    revalidatePath("/dashboard");
}
