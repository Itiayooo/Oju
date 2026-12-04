import { NextResponse, type NextRequest } from "next/server";

const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
const RESERVED = new Set(["www", "app"]);

export function proxy(req: NextRequest) {
    const host = (req.headers.get("host") ?? "").toLowerCase();

    if (host.endsWith(`.${ROOT}`)) {
        const sub = host.slice(0, -(ROOT.length + 1));
        if (sub && !sub.includes(".") && !RESERVED.has(sub)) {
            const url = req.nextUrl.clone();
            url.pathname = `/status/${sub}`;
            return NextResponse.rewrite(url);
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!api|_next|favicon.ico).*)"],
};