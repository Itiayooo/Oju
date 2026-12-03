import { lookup } from "node:dns/promises";
import net from "node:net";

function isPrivateV4(ip: string) {
    const [a, b] = ip.split(".").map(Number);
    return (
        a === 0 ||
        a === 10 ||
        a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
    );
}

function isPrivateV6(ip: string) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("::ffff:")) return true; // IPv4-mapped, block to be safe
    return /^(fc|fd|fe8|fe9|fea|feb)/.test(v);
}

export async function assertPublicUrl(raw: string) {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Only http and https URLs are allowed");
    }

    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addrs = net.isIP(host)
        ? [{ address: host }]
        : await lookup(host, { all: true });

    for (const { address } of addrs) {
        const bad = net.isIPv6(address) ? isPrivateV6(address) : isPrivateV4(address);
        if (bad) throw new Error("URL points to a private address");
    }
    return url;
}