import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get active PPP connections",
    async ({ client, headers }) => {
      const active = await client.write("/ppp/active/print");
      return NextResponse.json({ success: true, data: active }, { headers });
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to disconnect PPP session",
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

      await client.removePppActive(validation.data);
      return NextResponse.json(
        { success: true, message: "PPP session disconnected" },
        { headers },
      );
    },
  );
}
