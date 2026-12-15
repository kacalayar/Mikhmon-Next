import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getRouter } from "@/lib/router-config";
import { withRateLimit } from "@/lib/rate-limit";
import { testTcpConnection } from "@/lib/tcp-ping";

const checkApiRateLimit = withRateLimit("api");

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const rateLimit = checkApiRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests" },
      { status: 429, headers: rateLimit.headers },
    );
  }

  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401, headers: rateLimit.headers },
    );
  }

  const { id } = await params;
  const router = await getRouter(id);
  if (!router) {
    return NextResponse.json(
      { success: false, error: "Router not found" },
      { status: 404, headers: rateLimit.headers },
    );
  }

  const host = router.host.split(":")[0];
  const port = parseInt(router.host.split(":")[1]) || router.port || 8728;

  return testTcpConnection(host, port, rateLimit.headers);
}
