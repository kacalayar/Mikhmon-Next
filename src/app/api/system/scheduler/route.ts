import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get schedulers",
    async ({ client, headers }) => {
      const schedulers = await client.write("/system/scheduler/print");
      return NextResponse.json(
        { success: true, data: schedulers },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete scheduler",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");

      const validation = validateInput(idParamSchema, id);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: validation.error },
          { status: 400, headers },
        );
      }

      await client.write("/system/scheduler/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Scheduler deleted" },
        { headers },
      );
    },
  );
}
