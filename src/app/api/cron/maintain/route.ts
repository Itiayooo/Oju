import { NextResponse } from "next/server";
import { maintainPartitions } from "@/lib/partitions";

export const maxDuration = 60;

export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return new NextResponse("CRON_SECRET not set", { status: 500 });
    if (req.headers.get("authorization") !== `Bearer ${secret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    return NextResponse.json(await maintainPartitions());
}