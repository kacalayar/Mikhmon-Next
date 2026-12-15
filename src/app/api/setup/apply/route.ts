import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, setupConfigSchema } from "@/lib/validations";
import { executeSetupPlan, inspectRouter } from "@/lib/setup-executor";

export async function POST(request: NextRequest) {
  return withRouterClient(
    request,
    "sensitive",
    "Gagal menerapkan konfigurasi ke MikroTik",
    async ({ client, session, headers }) => {
      const body = await request.json();
      const validation = validateInput(setupConfigSchema, body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      const inspection = await inspectRouter(client, session.host);
      const result = await executeSetupPlan(client, validation.data, inspection);

      return NextResponse.json({ success: true, data: result }, { headers });
    },
  );
}
