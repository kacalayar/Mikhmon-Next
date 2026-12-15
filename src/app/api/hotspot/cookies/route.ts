import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get hotspot cookies",
    async ({ client, headers }) => {
      const hotspotCookies = await client.write("/ip/hotspot/cookie/print");
      return NextResponse.json(
        { success: true, data: hotspotCookies },
        { headers },
      );
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to remove cookie",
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

      await client.write("/ip/hotspot/cookie/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Cookie removed" },
        { headers },
      );
    },
  );
}
