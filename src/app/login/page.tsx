"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";

export default function LoginPage() {
    const [error, action, pending] = useActionState(login, null);

    return (
        <form action={action} className="mx-auto mt-20 flex max-w-sm flex-col gap-3">
            <input name="email" type="email" placeholder="Email" required className="border p-2" />
            <input name="password" type="password" placeholder="Password" required className="border p-2" />
            {error && <p className="text-red-600">{error}</p>}
            <button disabled={pending} className="border p-2">
                {pending ? "Logging in..." : "Log in"}
            </button>
        </form>
    );
}