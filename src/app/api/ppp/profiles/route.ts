import { NextRequest, NextResponse } from "next/server";
import { withRouterClient } from "@/lib/session";

export async function GET(request: NextRequest) {
  return withRouterClient(
    request,
    "readonly",
    "Failed to get PPP profiles",
    async ({ client, headers }) => {
      const profiles = await client.write("/ppp/profile/print");
      return NextResponse.json(
        { success: true, data: profiles },
        { headers },
      );
    },
  );
}
