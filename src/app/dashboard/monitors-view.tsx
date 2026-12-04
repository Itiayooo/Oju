"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { addMonitor, toggleMonitor, deleteMonitor } from "@/app/actions/monitors";

export type MonitorRow = {
    id: string;
    name: string;
    url: string;
    interval_seconds: number;
    status: "up" | "down" | "paused" | "pending";
    uptime: string | null;
};

const LABEL = { up: "Operational", down: "Down", paused: "Paused", pending: "Pending" };

export default function MonitorsView({ monitors, max }: { monitors: MonitorRow[]; max: number }) {
    const [open, setOpen] = useState(false);
    const [confirmId, setConfirmId] = useState<string | null>(null);
    const [, startTransition] = useTransition();

    const [error, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
        const res = await addMonitor(prev, fd);
        if (!res) setOpen(false);
        return res;
    }, null);

    useEffect(() => {
        const reset = (e: MouseEvent) => {
            if (!(e.target as HTMLElement).closest("[data-del]")) setConfirmId(null);
        };
        document.addEventListener("click", reset);
        return () => document.removeEventListener("click", reset);
    }, []);

    const full = monitors.length >= max;
    const up = monitors.filter((m) => m.status === "up").length;
    const down = monitors.filter((m) => m.status === "down").length;

    return (
        <div className="wrap">
            <div className="dh">
                <div>
                    <h2>Monitors</h2>
                    <p>{monitors.length} of {max} monitors used</p>
                </div>
                <button className="btn p" type="button" disabled={full} onClick={() => setOpen((o) => !o)}>
                    Add monitor
                </button>
            </div>

            <div className="panel">
                <div className="stats">
                    <div><b>{monitors.length}<small>/{max}</small></b><span>Monitors</span></div>
                    <div><b>{up}</b><span>Up</span></div>
                    <div><b>{down}</b><span>Down</span></div>
                </div>
            </div>

            <div className="panel" hidden={!open || full}>
                <div className="ph"><b>New monitor</b><span>Checked every 1 to 5 minutes</span></div>
                <form className="addf" action={action}>
                    <div className="f">
                        <label htmlFor="an">Name</label>
                        <input id="an" name="name" placeholder="Marketing site" required maxLength={60} />
                    </div>
                    <div className="f">
                        <label htmlFor="au">URL</label>
                        <input id="au" name="url" type="url" placeholder="https://acme.com" required />
                    </div>
                    <div className="f">
                        <label htmlFor="ai">Check every</label>
                        <select id="ai" name="interval" defaultValue="300">
                            <option value="60">1 minute</option>
                            <option value="120">2 minutes</option>
                            <option value="180">3 minutes</option>
                            <option value="300">5 minutes</option>
                        </select>
                    </div>
                    <button className="btn p" type="submit" disabled={pending}>
                        {pending ? "Adding..." : "Add"}
                    </button>
                </form>
                {error && <p className="limit" style={{ color: "var(--red)" }}>{error}</p>}
            </div>

            <div className="panel">
                {monitors.length === 0 ? (
                    <p className="empty">No monitors yet. Add your first URL to start checking it.</p>
                ) : (
                    <>
                        <div className="mh">
                            <span>Monitor</span><span>Status</span><span>Interval</span><span>Uptime</span><span></span>
                        </div>
                        {monitors.map((m) => (
                            <div className={`mrow ${m.status}`} key={m.id}>
                                <div className="mi"><b>{m.name}</b><span>{m.url}</span></div>
                                <div className="ms">{LABEL[m.status]}</div>
                                <div className="mn">Every {m.interval_seconds / 60} min</div>
                                <div className="mu">{m.uptime ? `${m.uptime}% uptime` : "—"}</div>
                                <div className="ma">
                                    <button
                                        className="ab"
                                        type="button"
                                        onClick={() => {
                                            setConfirmId(null);
                                            startTransition(async () => {
                                                await toggleMonitor(m.id);
                                            });
                                        }}
                                    >
                                        {m.status === "paused" ? "Resume" : "Pause"}
                                    </button>
                                    <button
                                        className={`ab${confirmId === m.id ? " c" : ""}`}
                                        type="button"
                                        data-del
                                        onClick={() => {
                                            if (confirmId === m.id) {
                                                setConfirmId(null);
                                                startTransition(async () => {
                                                    await deleteMonitor(m.id);
                                                });
                                            } else {
                                                setConfirmId(m.id);
                                            }
                                        }}
                                    >
                                        {confirmId === m.id ? "Confirm delete" : "Delete"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </>
                )}
                {full && (
                    <p className="limit">You’ve reached the limit of {max} monitors. Delete one to add another.</p>
                )}
            </div>
        </div>
    );
}