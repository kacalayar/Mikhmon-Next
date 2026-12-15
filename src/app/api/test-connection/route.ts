import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { validateInput, connectionTestSchema } from "@/lib/validations";
import { withRateLimit } from "@/lib/rate-limit";
import { testTcpConnection } from "@/lib/tcp-ping";

const checkRateLimit = withRateLimit("sensitive");

export async function POST(request: NextRequest) {
  const rateLimit = checkRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please try again later." },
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

  try {
    const body = await request.json();
    const validation = validateInput(connectionTestSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const { host, port } = validation.data;
    return testTcpConnection(host, port, rateLimit.headers);
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request" },
      { status: 400 },
    );
  }
}
