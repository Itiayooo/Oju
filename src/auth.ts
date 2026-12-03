import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { sql } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
    session: { strategy: "jwt" },
    pages: { signIn: "/login" },
    providers: [
        Credentials({
            credentials: { email: {}, password: {} },
            async authorize(creds) {
                const email = String(creds?.email ?? "").toLowerCase().trim();
                const password = String(creds?.password ?? "");

                const [user] = await sql`
          SELECT id, email, slug, password_hash FROM users WHERE email = ${email}
        `;
                if (!user) return null;

                const ok = await bcrypt.compare(password, user.password_hash);
                if (!ok) return null;

                return { id: user.id, email: user.email, slug: user.slug };
            },
        }),
    ],
    callbacks: {
        jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.slug = user.slug;
            }
            return token;
        },
        session({ session, token }) {
            session.user.id = token.id as string;
            session.user.slug = token.slug as string;
            return session;
        },
    },
});