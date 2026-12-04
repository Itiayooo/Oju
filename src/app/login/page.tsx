"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "@/app/actions/auth";

export default function LoginPage() {
    const [error, action, pending] = useActionState(login, null);

    return (
        <div className="wrap">
            <div className="auth">
                <h2>Welcome back</h2>
                <p className="l">Log in to see how your monitors are doing.</p>
                <form action={action}>
                    <div className="f">
                        <label htmlFor="email">Email</label>
                        <input id="email" name="email" type="email" placeholder="you@company.com" required autoComplete="email" />
                    </div>
                    <div className="f">
                        <label htmlFor="password">Password</label>
                        <input id="password" name="password" type="password" placeholder="Your password" required autoComplete="current-password" />
                    </div>
                    {error && <p className="err">{error}</p>}
                    <button className="btn p" type="submit" disabled={pending}>
                        {pending ? "Logging in..." : "Log in"}
                    </button>
                </form>
                <p className="alt">New to Oju? <Link href="/signup">Create an account</Link></p>
            </div>
        </div>
    );
}