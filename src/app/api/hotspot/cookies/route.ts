import { NextRequest, NextResponse } from "next/server";
import { withRouterClient, withRouterDeleteById } from "@/lib/session";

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
  return withRouterDeleteById(
    request,
    "/ip/hotspot/cookie/remove",
    "Failed to remove cookie",
    "Cookie removed",
  );
}
