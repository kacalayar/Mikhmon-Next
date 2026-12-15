import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedClient } from "@/lib/session";
import { withRateLimit } from "@/lib/rate-limit";
import { validateInput, setupConfigSchema } from "@/lib/validations";
import { executeSetupPlan, inspectRouter } from "@/lib/setup-executor";

const checkSensitiveRateLimit = withRateLimit("sensitive");

export async function POST(request: NextRequest) {
  const rateLimit = checkSensitiveRateLimit(request);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many requests. Please wait a moment." },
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
    const body = await request.json();
    const validation = validateInput(setupConfigSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400, headers: rateLimit.headers },
      );
    }

    const inspection = await inspectRouter(client, session.host);
    const result = await executeSetupPlan(client, validation.data, inspection);

    return NextResponse.json(
      { success: true, data: result },
      { headers: rateLimit.headers },
    );
  } catch (err) {
    console.error("Setup apply API error:", err);
    return NextResponse.json(
      { success: false, error: "Gagal menerapkan konfigurasi ke MikroTik" },
      { status: 500, headers: rateLimit.headers },
    );
  } finally {
    await client.disconnect().catch(() => {});
  }
}
