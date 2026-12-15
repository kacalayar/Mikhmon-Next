import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get hotspot servers",
    async ({ client, headers }) => {
      const servers = await client.write("/ip/hotspot/print");
      return NextResponse.json(
        { success: true, data: servers },
        { headers },
      );
    },
  );
}
