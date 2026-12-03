import Link from "next/link";

export default function Home() {
    return (
        <main className="mx-auto mt-20 max-w-xl">
            <h1 className="text-2xl">Oju</h1>
            <p className="mt-2">Uptime monitoring with public status pages.</p>
            <div className="mt-6 flex gap-3">
                <Link href="/signup" className="border p-2">Sign up</Link>
                <Link href="/login" className="border p-2">Log in</Link>
            </div>
        </main>
    );
}