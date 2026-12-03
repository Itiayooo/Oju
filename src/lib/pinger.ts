import { assertPublicUrl } from "@/lib/ssrf";

export type CheckResult = {
    status_code: number | null;
    response_ms: number | null;
    is_up: boolean;
    error: string | null;
};

export async function checkUrl(rawUrl: string, expected: number): Promise<CheckResult> {
    const start = performance.now();
    try {
        let url = rawUrl;

        // follow redirects by hand so every hop gets the SSRF check
        for (let hop = 0; hop <= 3; hop++) {
            await assertPublicUrl(url);

            const res = await fetch(url, {
                method: "GET",
                redirect: "manual",
                signal: AbortSignal.timeout(10_000),
                headers: { "User-Agent": "OjuMonitor/1.0" },
            });
            res.body?.cancel();

            const loc = res.headers.get("location");
            if (res.status >= 300 && res.status < 400 && res.status !== expected && loc) {
                url = new URL(loc, url).toString();
                continue;
            }

            return {
                status_code: res.status,
                response_ms: Math.round(performance.now() - start),
                is_up: res.status === expected,
                error: null,
            };
        }

        return { status_code: null, response_ms: null, is_up: false, error: "Too many redirects" };
    } catch (e) {
        const err = e as Error;
        return {
            status_code: null,
            response_ms: null,
            is_up: false,
            error: err.name === "TimeoutError" ? "Timed out after 10s" : err.message,
        };
    }
}