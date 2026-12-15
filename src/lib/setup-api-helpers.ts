import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { withRateLimit, type RateLimitType } from "@/lib/rate-limit";

export async function requireSetupAuth(
  request: NextRequest,
  limitType: RateLimitType,
): Promise<
  | { ok: true; headers: Record<string, string> }
  | { ok: false; response: NextResponse }
> {
  const rateLimit = withRateLimit(limitType)(request);
  if (!rateLimit.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Too many requests" },
        { status: 429, headers: rateLimit.headers },
      ),
    };
  }

  const session = await auth();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401, headers: rateLimit.headers },
      ),
    };
  }

  return { ok: true, headers: rateLimit.headers };
}
