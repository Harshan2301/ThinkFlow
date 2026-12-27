import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handleCron(request: Request): Promise<NextResponse> {
  const cronSecret = process.env.CRON_SECRET;
  const dispatchToken = process.env.GITHUB_DISPATCH_TOKEN;
  if (!cronSecret || !dispatchToken) {
    return NextResponse.json({ error: "Backup scheduler is not configured" }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const supplied = authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : "";
  if (!verifyPassword(supplied, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repository = process.env.GITHUB_REPOSITORY ?? "Harshan2301/ThinkFlow";
  const workflowRef = process.env.GITHUB_WORKFLOW_REF ?? "main";
  const [owner, repo] = repository.split("/");
  if (!owner || !repo) {
    return NextResponse.json({ error: "GitHub repository is not configured" }, { status: 503 });
  }

  const dispatchUrl = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/thinkflow-backup.yml/dispatches`;
  const dispatchResponse = await fetch(dispatchUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${dispatchToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ ref: workflowRef }),
  });

  if (dispatchResponse.status === 204) {
    return NextResponse.json({ ok: true, dispatched: true });
  }
  return NextResponse.json(
    { ok: false, error: "GitHub workflow dispatch failed", githubStatus: dispatchResponse.status },
    { status: 502 },
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  return handleCron(request);
}

export async function POST(request: Request): Promise<NextResponse> {
  return handleCron(request);
}
