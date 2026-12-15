import { NextRequest, NextResponse } from "next/server";
import { withRouterClient, withRouterDeleteById } from "@/lib/session";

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
  return withRouterDeleteById(
    request,
    "/ppp/active/remove",
    "Failed to disconnect PPP session",
    "PPP session disconnected",
  );
}
