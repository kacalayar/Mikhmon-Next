import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get active connections",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const server = searchParams.get("server") || undefined;

      if (server && server.length > 100) {
        return NextResponse.json(
          { success: false, error: "Invalid server parameter" },
          { status: 400, headers },
        );
      }

      const active = await client.getHotspotActive(server);
      return NextResponse.json({ success: true, data: active }, { headers });
    },
  );
}

export async function DELETE(request: NextRequest) {
  return withRouterClient(
    request,
    "api",
    "Failed to remove connection",
    async ({ client, headers }) => {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get("id");

      if (!id || id.length > 50) {
        return NextResponse.json(
          { success: false, error: "Valid connection ID is required" },
          { status: 400, headers },
        );
      }

      await client.removeHotspotActive(id);
      return NextResponse.json(
        { success: true, message: "Connection removed successfully" },
        { headers },
      );
    },
  );
}
