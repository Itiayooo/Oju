import Link from "next/link";
import { connection } from "next/server";
import { auth, signOut } from "@/auth";
import Logo from "./logo";

export default async function Nav() {
    await connection();
    const session = await auth();

    return (
        <nav className="nav">
            <Logo />
            <div className="nr">
                {session ? (
                    <>
                        <Link className="tl" href={`/status/${session.user.slug}`}>My status page</Link>
                        <form
                            action={async () => {
                                "use server";
                                await signOut({ redirectTo: "/" });
                            }}
                        >
                            <button className="btn s" type="submit">Log out</button>
                        </form>
                    </>
                ) : (
                    <>
                        <Link className="tl" href="/login">Log in</Link>
                        <Link className="btn p s" href="/signup">Sign up</Link>
                    </>
                )}
            </div>
        </nav>
    );
}