import Link from "next/link";

function rng(seed: number) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function days(seed: number, bad: Record<number, number> = {}) {
    const r = rng(seed);
    return Array.from({ length: 90 }, (_, i) => (bad[i] !== undefined ? bad[i] : r() > 0.97 ? 99.2 : 100));
}

function color(v: number) {
    return v >= 99.5 ? "var(--green)" : v >= 95 ? "var(--red-soft)" : "var(--red)";
}

const demo = [
    { name: "Website", uptime: "99.98%", data: days(1) },
    { name: "API", uptime: "99.84%", data: days(2, { 41: 96.5, 77: 91.2 }) },
];

const features = [
    ["Checks every 1 to 5 minutes", "Add a URL and pick how often we look. Five monitors are free on every account."],
    ["Alerts that mean something", "After three failed checks in a row we open an incident and email you. When the site recovers, it closes."],
    ["A public status page", "Every account gets its own address, like yourname.oju.app, that anyone can visit."],
    ["90 days of history", "Daily uptime, response times for the last 24 hours, and a full log of past incidents."],
];

export default function Home() {
    return (
        <div className="wrap">
            <div className="heroWrap">
                <svg className="eye" viewBox="0 0 1000 400" aria-hidden="true">
                    <path d="M10 200C170 60 330 14 500 14s330 46 490 186C830 340 670 386 500 386S170 340 10 200Z" />
                    <circle cx="500" cy="200" r="132" />
                    <circle cx="500" cy="200" r="52" />
                </svg>
                <div className="hero">
                    <h1>Know when your site goes down</h1>
                    <p className="sub">
                        Oju checks your websites every few minutes, emails you the moment something breaks, and gives you a
                        public status page your customers can trust.
                    </p>
                    <div className="cta">
                        <Link className="btn p" href="/signup">Start monitoring</Link>
                        <Link className="btn" href="/login">Log in</Link>
                    </div>
                </div>
            </div>

            <div className="panel">
                <div className="ph"><b>acme.oju.app</b><span>Past 90 days</span></div>
                {demo.map((m) => (
                    <div className="svc" key={m.name}>
                        <div className="top">
                            <b>{m.name}<em>Operational</em></b>
                            <span>{m.uptime} uptime</span>
                        </div>
                        <div className="bars">
                            {m.data.map((v, i) => (
                                <div key={i} style={{ background: color(v) }} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            <div className="panel feat">
                {features.map(([title, text]) => (
                    <div key={title}><b>{title}</b><span>{text}</span></div>
                ))}
            </div>

            <div className="final">
                <h2>Set up your first monitor<br />in under a minute</h2>
                <div className="cta">
                    <Link className="btn p" href="/signup">Create a free account</Link>
                </div>
            </div>
        </div>
    );
}