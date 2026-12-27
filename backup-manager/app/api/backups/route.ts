import { NextResponse } from "next/server";
import { getBackupOverview } from "@/lib/backup-store";
import { isAuthenticated } from "@/lib/session-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await getBackupOverview());
}
