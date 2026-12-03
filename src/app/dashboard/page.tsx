import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { sql } from "@/lib/db";
import { toggleMonitor, deleteMonitor } from "@/app/actions/monitors";
import AddMonitorForm from "./add-monitor-form";

type Monitor = {
    id: string;
    name: string;
    url: string;
    interval_seconds: number;
    is_active: boolean;
};

export default async function DashboardPage() {
    const session = await auth();
    if (!session) redirect("/login");

    const monitors = await sql<Monitor[]>`
    SELECT id, name, url, interval_seconds, is_active
    FROM monitors
    WHERE user_id = ${session.user.id}
    ORDER BY created_at DESC
  `;

    return (
        <main className="mx-auto mt-20 max-w-xl">
            <h1 className="text-xl">Logged in as {session.user.email}</h1>
            <p>Your status page: {session.user.slug}.oju.app</p>

            <AddMonitorForm />

            <ul className="mt-8 flex flex-col gap-3">
                {monitors.map((m) => (
                    <li key={m.id} className="border p-3">
                        <p>
                            {m.name} {m.is_active ? "" : "(paused)"}
                        </p>
                        <p className="text-sm">{m.url}</p>
                        <p className="text-sm">Every {m.interval_seconds / 60} min</p>
                        <div className="mt-2 flex gap-2">
                            <form action={toggleMonitor.bind(null, m.id)}>
                                <button className="border px-2">{m.is_active ? "Pause" : "Resume"}</button>
                            </form>
                            <form action={deleteMonitor.bind(null, m.id)}>
                                <button className="border px-2">Delete</button>
                            </form>
                        </div>
                    </li>
                ))}
                {monitors.length === 0 && <p>No monitors yet.</p>}
            </ul>

            <form
                action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/login" });
                }}
            >
                <button className="mt-8 border p-2">Sign out</button>
            </form>
        </main>
    );
}