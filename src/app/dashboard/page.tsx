import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

export default async function DashboardPage() {
    const session = await auth();
    if (!session) redirect("/login");

    return (
        <main className="mx-auto mt-20 max-w-xl">
            <h1 className="text-xl">Logged in as {session.user.email}</h1>
            <p>Your status page: {session.user.slug}.oju.app</p>
            <form
                action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/login" });
                }}
            >
                <button className="mt-4 border p-2">Sign out</button>
            </form>
        </main>
    );
}