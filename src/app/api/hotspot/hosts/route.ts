import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";
import { validateInput, idParamSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get hotspot hosts",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const authorized = searchParams.get("authorized");
      const bypassed = searchParams.get("bypassed");

      let hosts;
      if (authorized === "yes") {
        hosts = await client.write("/ip/hotspot/host/print", [
          "?authorized=yes",
        ]);
      } else if (bypassed === "yes") {
        hosts = await client.write("/ip/hotspot/host/print", [
          "?bypassed=yes",
        ]);
      } else {
        hosts = await client.write("/ip/hotspot/host/print");
      }

      return NextResponse.json({ success: true, data: hosts }, { headers });
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to delete host",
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

      await client.write("/ip/hotspot/host/remove", [
        `=.id=${validation.data}`,
      ]);
      return NextResponse.json(
        { success: true, message: "Host deleted" },
        { headers },
      );
    },
  );
}
