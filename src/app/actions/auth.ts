
"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { sql } from "@/lib/db";
import { signIn } from "@/auth";

const RESERVED = new Set([
    "www", "app", "api", "admin", "dashboard", "login", "signup",
    "status", "mail", "oju", "help", "docs", "blog",
]);

export async function signup(_prev: string | null, formData: FormData) {
    const email = String(formData.get("email") ?? "").toLowerCase().trim();
    const password = String(formData.get("password") ?? "");
    const slug = String(formData.get("slug") ?? "").toLowerCase().trim();
    const name = String(formData.get("name") ?? "").trim();

    if (!/^\S+@\S+\.\S+$/.test(email)) return "Enter a valid email";
    if (password.length < 8) return "Password must be at least 8 characters";
    if (!/^[a-z0-9-]{3,32}$/.test(slug)) return "Slug: 3-32 chars, lowercase letters, numbers, hyphens";
    if (RESERVED.has(slug)) return "That slug is reserved";
    if (name.length < 1 || name.length > 60) return "Enter a name or company (max 60 characters)";

    const hash = await bcrypt.hash(password, 12);

    try {
        await sql`
            INSERT INTO users (email, password_hash, slug, name)
            VALUES (${email}, ${hash}, ${slug}, ${name})
        `;
    } catch (e: any) {
        if (e.code === "23505") return "Email or slug already taken";
        throw e;
    }

    // throws a redirect on success, so keep it outside the try block
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
    return null;
}

export async function login(_prev: string | null, formData: FormData) {
    try {
        await signIn("credentials", {
            email: formData.get("email"),
            password: formData.get("password"),
            redirectTo: "/dashboard",
        });
    } catch (e) {
        if (e instanceof AuthError) return "Wrong email or password";
        throw e; // the redirect needs to pass through
    }
    return null;
}
