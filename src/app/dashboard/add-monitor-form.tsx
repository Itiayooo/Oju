"use client";

import { useActionState } from "react";
import { addMonitor } from "@/app/actions/monitors";

export default function AddMonitorForm() {
    const [error, action, pending] = useActionState(addMonitor, null);

    return (
        <form action={action} className="mt-6 flex flex-col gap-3">
            <input name="name" placeholder="Name (e.g. My API)" required className="border p-2" />
            <input name="url" placeholder="https://example.com" required className="border p-2" />
            <select name="interval" defaultValue="60" className="border p-2">
                <option value="60">Every 1 minute</option>
                <option value="180">Every 3 minutes</option>
                <option value="300">Every 5 minutes</option>
            </select>
            {error && <p className="text-red-600">{error}</p>}
            <button disabled={pending} className="border p-2">
                {pending ? "Adding..." : "Add monitor"}
            </button>
        </form>
    );
}