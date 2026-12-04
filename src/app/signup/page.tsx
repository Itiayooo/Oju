"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signup } from "@/app/actions/auth";

export default function SignupPage() {
    const [error, action, pending] = useActionState(signup, null);
    const [slug, setSlug] = useState("");
    const [touched, setTouched] = useState(false);

    return (
        <div className="wrap">
            <div className="auth">
                <h2>Create your account</h2>
                <p className="l">Start monitoring in a minute. No card needed.</p>
                <form action={action}>
                    <div className="f">
                        <label htmlFor="name">Name or company</label>
                        <input
                            id="name"
                            name="name"
                            placeholder="Acme"
                            required
                            maxLength={60}
                            autoComplete="organization"
                            onChange={(e) => {
                                if (!touched) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                            }}
                        />
                        <small>Shown at the top of your public status page.</small>
                    </div>
                    <div className="f">
                        <label htmlFor="email">Email</label>
                        <input id="email" name="email" type="email" placeholder="you@company.com" required autoComplete="email" />
                    </div>
                    <div className="f">
                        <label htmlFor="password">Password</label>
                        <input id="password" name="password" type="password" placeholder="At least 8 characters" minLength={8} required autoComplete="new-password" />
                    </div>
                    <div className="f">
                        <label htmlFor="slug">Status page address</label>
                        <div className="sd">
                            <input
                                id="slug"
                                name="slug"
                                placeholder="acme"
                                value={slug}
                                pattern="[a-z0-9\-]{3,32}"
                                required
                                onChange={(e) => {
                                    setTouched(true);
                                    setSlug(e.target.value.toLowerCase());
                                }}
                            />
                            <span>.oju.app</span>
                        </div>
                    </div>
                    {error && <p className="err">{error}</p>}
                    <button className="btn p" type="submit" disabled={pending}>
                        {pending ? "Creating..." : "Create account"}
                    </button>
                </form>
                <p className="alt">Already have an account? <Link href="/login">Log in</Link></p>
            </div>
        </div>
    );
}