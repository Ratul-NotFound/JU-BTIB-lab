import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  let isHealthy = true;

  try {
    await db.$queryRaw`SELECT 1`;
  } catch (err: unknown) {
    isHealthy = false;
    console.error("[HealthCheck] Database probe failed:", err instanceof Error ? err.message : err);
  }

  return NextResponse.json(
    {
      status: isHealthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
    },
    {
      status: isHealthy ? 200 : 503,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
