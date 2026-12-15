import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedClient } from "@/lib/session";
import { withRateLimit } from "@/lib/rate-limit";
import { inspectRouter } from "@/lib/setup-executor";

const checkReadRateLimit = withRateLimit("readonly");

export async function GET(request: NextRequest) {
  const rateLimit = checkReadRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rateLimit.headers },
    );
  }

  const { client, error, session } = await getAuthenticatedClient();
  if (!client || !session) {
    return NextResponse.json(
      { success: false, error: error || "Unauthorized" },
      { status: 401, headers: rateLimit.headers },
    );
  }

  try {
    const result = await inspectRouter(client, session.host);
    return NextResponse.json(
      { success: true, data: result },
      { headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup inspect API error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menginspeksi router MikroTik" },
      { status: 500, headers: rateLimit.headers },
    );
  } finally {
    await client.disconnect().catch(() => {});
  }
}
